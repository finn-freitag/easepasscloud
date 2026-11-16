'use client';
import { ChangeEvent, FormEvent, useEffect, useState } from "react";
import { DashboardViewProps } from "../dashboardViewProps/DashboardViewProps";
import { Database } from "@/backend/models/Database";
import Button from "@/components/Button/Button";
import buttonStyle from "@/components/Button/Button.module.scss";
import styles from "./DatabaseDashboardView.module.scss";
import generalstyles from "@/components/GeneralStyles.module.scss";
import Overlay from "@/components/Overlay/Overlay";
import InputField from "@/components/InputField/InputField";
import InputSwitch from "@/components/InputSwitch/InputSwitch";

export function DatabaseDashboardView(props: DashboardViewProps) {
    const [databases, setDatabases] = useState<Database[]>([]);
    const [overlayVisible, setOverlayVisible] = useState(false);
    const [databaseName, setDatabaseName] = useState("");
    const [file, setFile] = useState<File | null>(null);
    const [isUpload, setIsUpload] = useState(false);
    const [isLockable, setIsLockable] = useState(false);
    const [reloadDBTrigger, reloadDatabases] = useState(false);
    const [editDatabase, setEditDatabase] = useState<Database|null>(null);
    const [dbEdited, setDbEdited] = useState(false);
    const [deleteConfirmation, setDeleteConfirmation] = useState(false);
    const [createAccessToken, setCreateAccessToken] = useState(true);
    const [host, setHost] = useState<string|null>(null);

    useEffect(()=>{
        fetch("/api/serverconfig/get/host", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({sessionToken: props.sessionToken})})
            .then(r=>r.json())
            .then(data => {
                if(data.success)
                    setHost(data.host);
            })
            .catch(() => {});
    },[]);

    useEffect(()=>{
        fetch("/api/database", {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({sessionToken: props.sessionToken})})
            .then(r=>r.json())
            .then(data => {
                console.log(data);
                if(data.success) {
                    setDatabases(data.databases);
                } else {
                    props.setInfoMessage("Failed to load databases: " + data.message);
                }
            })
            .catch(() => {
                props.setInfoMessage("Failed to load databases: Network error.");
            });
    },[reloadDBTrigger]);

    useEffect(()=>{
        const interval = setInterval(()=>reloadDatabases(prev => !prev), props.defaultValues.viewUpdateTime);
        return () => clearInterval(interval);
    }, []);

    function createDatabase() {
        setIsUpload(false);
        setOverlayVisible(true);
        setDatabaseName("");
        setIsLockable(true);
    }

    function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
        setIsUpload(true);
        setOverlayVisible(true);
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setDatabaseName(e.target.files[0].name.split('.').slice(0, -1).join('.'));
        }
        else
            setDatabaseName("");
        setIsLockable(true);
    }

    function createDatabaseFinish() {
        setOverlayVisible(false);
        props.setInfoMessage('Database creation is not yet implemented. ❌');
        //reloadDatabases(!reloadDBTrigger);
    }

    async function uploadDatabaseFinish(e: FormEvent) {
        e.preventDefault();
        setOverlayVisible(false);
        if (!file) return;

        const formData = new FormData();
        formData.append('databaseFile', file);
        formData.append('sessionToken', props.sessionToken);
        formData.append('databaseName', databaseName);
        formData.append('isLockable', isLockable ? "true" : "false");

        fetch('/api/database/userupload', {
                method: 'POST',
                body: formData,
            })
            .then(r => r.json())
            .then(data => {
                if (data.success) {
                    props.user.databaseIDs.push(data.databaseID);
                    if(createAccessToken){
                        createDBAccessToken(data.databaseID, new Date(Date.now() + props.defaultValues.accessTokenExpiryDays*24*60*60*1000))
                        .then(success=>{
                            if(success) {
                                reloadDatabases(!reloadDBTrigger);
                                props.setInfoMessage('Database and access token created successfully. (Expiry: ' + props.defaultValues.accessTokenExpiryDays + ' days)');
                            } else
                                props.setInfoMessage('Database uploaded but failed to create access token.');
                        });
                    }else
                        props.setInfoMessage('Database uploaded successfully.');
                } else {
                    props.setInfoMessage('Failed to upload database: ' + data.message);
                }
            })
            .catch(() => {
                props.setInfoMessage('Failed to upload database: Network error.');
            });
        reloadDatabases(!reloadDBTrigger);
    }

    async function createDBAccessToken(database: string, expiresAt: Date|null): Promise<boolean> {
        let body = {
            username: props.user.username,
            databaseID: database,
            expiresAt: expiresAt,
            sessionToken: props.sessionToken
        };
        const response = await fetch("/api/accesstokens/create", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify(body)
        });
        const data = await response.json();
        if(data.success) {
            return true;
        } else {
            return false;
        }
    }

    function editDatabaseSave() {
        if(!dbEdited || !editDatabase) {
            setEditDatabase(null);
            return;
        }
        fetch("/api/database/metadata", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({database: editDatabase, sessionToken: props.sessionToken})
        })
        .then(r=>r.json())
        .then(data => {
            if(data.success) {
                props.setInfoMessage("Database updated successfully.");
                setEditDatabase(null);
                reloadDatabases(!reloadDBTrigger);
                setDbEdited(false);
                setDeleteConfirmation(false);
            } else {
                props.setInfoMessage("Failed to update database: " + data.message);
            }
        })
        .catch(() => {
            props.setInfoMessage("Failed to update database: Network error.");
        });
    }

    function shareLinkAction(action: "create"|"revoke") {
        if(!editDatabase) return;
        const databaseId = editDatabase.id;
        fetch("/api/database/share", {
            method: "POST",
            headers: {"Content-Type": "application/json"},
            body: JSON.stringify({databaseId: databaseId, sessionToken: props.sessionToken, action: action})
        })
        .then(r=>r.json())
        .then(data => {
            if(data.success) {
                // Keep unsaved edits of the other fields, only the link changes.
                setEditDatabase(prev => prev && prev.id === databaseId ? {...prev, shareToken: action === "create" ? data.shareToken : undefined} : prev);
                reloadDatabases(prev => !prev);
                props.setInfoMessage(action === "create" ? "Read-only link created." : "Read-only link revoked.");
            } else {
                props.setInfoMessage("Failed to " + action + " read-only link: " + data.message);
            }
        })
        .catch(() => {
            props.setInfoMessage("Failed to " + action + " read-only link: Network error.");
        });
    }

    function copyShareLink(url: string) {
        navigator.clipboard.writeText(url)
            .then(() => props.setInfoMessage("Read-only link copied to clipboard."))
            .catch(() => props.setInfoMessage("Failed to copy the link. Please copy it manually."));
    }

    const shareUrl = editDatabase?.shareToken ? (host ?? window.location.origin) + "/share/" + editDatabase.shareToken : null;

    function typeDelete(val: string) {
        if(val === "delete" && editDatabase) {
            fetch("/api/database/delete", {
                method: "POST",
                headers: {"Content-Type": "application/json"},
                body: JSON.stringify({databaseId: editDatabase.id, sessionToken: props.sessionToken})
            })
            .then(r=>r.json())
            .then(data => {
                if(data.success) {
                    props.setInfoMessage("Database deleted successfully.");
                    setEditDatabase(null);
                    reloadDatabases(!reloadDBTrigger);
                    setDbEdited(false);
                    setDeleteConfirmation(false);
                } else {
                    props.setInfoMessage("Failed to delete database: " + data.message);
                }
            })
            .catch(() => {
                props.setInfoMessage("Failed to delete database: Network error.");
            });
        }
    }

    return (
        <div className={generalstyles.view}>
            <h2 style={{width:"100%",textAlign:"center"}}>Databases</h2>
            <div className={generalstyles.menuItem}>
                <strong>Database Name</strong>
                <div className={styles.databaseItemRight}>
                    <strong>Last Modified</strong>
                    <strong>Lock status</strong>
                    <div style={{width:"3rem"}}></div>
                </div>
            </div>
            {databases.filter(x=>props.user.databaseIDs.includes(x.id)).map((db,i) => (
                <div key={i} className={generalstyles.menuItem}>
                    <div>{db.name}</div>
                    <div className={styles.databaseItemRight}>
                        <div>{new Date(db.lastModified).toLocaleDateString()}</div>
                        <div>{db.lockable ? (db.locked ? "locked" : "not locked") : "not lockable"}</div>
                        <Button caption="⋮" onClick={() => setEditDatabase(db)} />
                    </div>
                </div>
            ))}
            <form className={styles.buttons} onSubmit={uploadDatabaseFinish}>
                {/*<Button caption="Create new database" onClick={createDatabase} disabled />*/}
                <label className={buttonStyle.button} style={{display:"block"}}>
                    <input type="file" onChange={(e) => handleFileChange(e)} style={{display:"none"}} />
                    Upload database
                </label>
                <Overlay visible={overlayVisible} onSideClick={() => setOverlayVisible(false)}>
                    <div className={styles.overlayContent}>
                        <h2>{isUpload ? "Upload Database" : "Create Database"}</h2>
                        <InputField
                            caption="Database name:"
                            value={databaseName}
                            onChange={setDatabaseName}/>
                        <InputSwitch
                            caption="is lockable"
                            value={isLockable}
                            onChange={setIsLockable} />
                        <InputSwitch
                            caption={"Create access token (" + props.defaultValues.accessTokenExpiryDays + " days)"}
                            value={createAccessToken}
                            onChange={setCreateAccessToken} />
                        <Button
                            type={isUpload ? "submit" : "button"}
                            caption={isUpload ? "Upload" : "Create"}
                            onClick={isUpload ? ()=>{} : createDatabaseFinish} />
                    </div>
                </Overlay>
            </form>
            {databases.filter(x=>!props.user.databaseIDs.includes(x.id)).length > 0 && <div className={styles.adminHint}>As admin you can also see databases of other users:</div>}
            {databases.filter(x=>!props.user.databaseIDs.includes(x.id)).map((db,i) => (
                <div key={i} className={generalstyles.menuItem}>
                    <div>{db.name}</div>
                    <div className={styles.databaseItemRight}>
                        <div>{new Date(db.lastModified).toLocaleDateString()}</div>
                        <div>{db.lockable ? (db.locked ? "locked" : "not locked") : "not lockable"}</div>
                        <Button caption="⋮" onClick={() => setEditDatabase(db)} />
                    </div>
                </div>
            ))}
            <Overlay visible={editDatabase !== null} onSideClick={() => {setEditDatabase(null); setDbEdited(false); setDeleteConfirmation(false);}}>
                <div className={styles.editDatabaseContainer}>
                    <h2>Edit Database: {editDatabase?.name}</h2>
                    <InputField
                        caption="Database name:"
                        value={editDatabase?.name || ""}
                        onChange={(val) => {
                            if(editDatabase){
                                setEditDatabase({...editDatabase, name: val});
                                setDbEdited(true);
                            }
                        }} />
                    <InputSwitch
                        caption="locked"
                        value={editDatabase?.locked || false}
                        onChange={(val) => {
                            if(editDatabase){
                                setEditDatabase({...editDatabase, locked: val});
                                setDbEdited(true);
                            }
                        }} />
                    <InputSwitch
                        caption="is lockable"
                        value={editDatabase?.lockable || false}
                        onChange={(val) => {
                            if(editDatabase){
                                setEditDatabase({...editDatabase, lockable: val});
                                setDbEdited(true);
                            }
                        }} />
                    <div className={styles.shareLink}>
                        <strong>Read-only link</strong>
                        {shareUrl ? <>
                            <textarea
                                className={styles.shareLinkUrl}
                                readOnly
                                rows={3}
                                value={shareUrl}
                                onFocus={(e) => e.target.select()} />
                            <div className={styles.hint}>Anyone who knows this link can download the encrypted database. Revoke it to make the link stop working.</div>
                            <div className={styles.editDbButtons}>
                                <Button caption="Copy link" onClick={() => copyShareLink(shareUrl)} />
                                <Button caption="Revoke link" onClick={() => shareLinkAction("revoke")} />
                            </div>
                        </> : <>
                            <div className={styles.hint}>Create a long random link to open this database read-only, e.g. in the Ease Pass mobile app.</div>
                            <div className={styles.editDbButtons}>
                                <Button caption="Create read-only link" onClick={() => shareLinkAction("create")} />
                            </div>
                        </>}
                    </div>
                    <div className={styles.editDbButtons}>
                        <Button caption="Save" onClick={() => editDatabaseSave()} />
                        <Button caption="Delete" onClick={() => setDeleteConfirmation(true)} />
                    </div>
                    {deleteConfirmation && <InputField
                        caption="Type 'delete' to confirm deletion:"
                        onChange={(val) => typeDelete(val)} />
                    }
                </div>
            </Overlay>
        </div>
    );
}