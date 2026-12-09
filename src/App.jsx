import JSZip from "jszip";
import { useState, useRef, useEffect } from "react";
import Cropper from "react-easy-crop";
import "react-easy-crop/react-easy-crop.css";
import "./App.css";
import { authApi, profilesApi, projectsApi, assetsApi, versionsApi } from "./api";

import {
  ArrowLeft,
  Images, HardDrive, CheckCircle, Palette, Languages, ShieldCheck, ChevronDown,
  LayoutDashboard,
  FolderOpen,
  UploadCloud,
  SlidersHorizontal,
  Image,
  Settings,
} from "lucide-react";

const isAuto = profile => profile?.height === null;
const dimensions = (profile, image) => {
  const height = isAuto(profile) ? Math.max(1, Math.round(profile.width * image.naturalHeight / image.naturalWidth)) : profile.height;
  if (!Number.isInteger(height) || height > 8192 || profile.width * height > 32000000) throw new Error("Output exceeds the supported image dimensions.");
  return { ...profile, height };
};
const heightLabel = profile => isAuto(profile) ? "Auto" : profile.height;

async function renderImage(imageElement, profile, mode, area) {
      const canvas = document.createElement("canvas");
      canvas.width = profile.width;
      canvas.height = dimensions(profile, imageElement).height;

      const context = canvas.getContext("2d");

      if (!context) {
        throw new Error("Could not create image processing context.");
      }

      const mimeTypes = {
        JPG: "image/jpeg",
        PNG: "image/png",
        WebP: "image/webp",
      };

      const mimeType = mimeTypes[profile.format] || "image/jpeg";
      const quality = profile.quality / 100;

      if (mimeType === "image/jpeg") {
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }

      if (isAuto(profile)) {
        context.drawImage(imageElement, 0, 0, canvas.width, canvas.height);
      } else if (mode === "crop") {
        const { x, y, width, height } = area;

        context.drawImage(
          imageElement,
          x,
          y,
          width,
          height,
          0,
          0,
          canvas.width,
          canvas.height,
        );
      } else {
        // BLUR BACKGROUND

        const backgroundScale = Math.max(
          canvas.width / imageElement.naturalWidth,
          canvas.height / imageElement.naturalHeight,
        );

        const backgroundWidth = imageElement.naturalWidth * backgroundScale;
        const backgroundHeight = imageElement.naturalHeight * backgroundScale;

        const backgroundX = (canvas.width - backgroundWidth) / 2;
        const backgroundY = (canvas.height - backgroundHeight) / 2;

        context.save();

        context.filter = "blur(25px)";
        context.drawImage(
          imageElement,
          backgroundX - 30,
          backgroundY - 30,
          backgroundWidth + 60,
          backgroundHeight + 60,
        );

        context.restore();

        // ORIGINAL IMAGE IN THE CENTER

        const foregroundScale = Math.min(
          canvas.width / imageElement.naturalWidth,
          canvas.height / imageElement.naturalHeight,
        );

        const foregroundWidth = imageElement.naturalWidth * foregroundScale;
        const foregroundHeight = imageElement.naturalHeight * foregroundScale;

        const foregroundX = (canvas.width - foregroundWidth) / 2;
        const foregroundY = (canvas.height - foregroundHeight) / 2;

        context.drawImage(
          imageElement,
          foregroundX,
          foregroundY,
          foregroundWidth,
          foregroundHeight,
        );
      }

      const blob = await new Promise((resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (result) {
              resolve(result);
            } else {
              reject(new Error("Image could not be generated."));
            }
          },
          mimeType,
          mimeType === "image/png" ? undefined : quality,
        );
      });

      if (blob.type !== mimeType) throw new Error("Unsupported export format.");
  return blob;
}

async function loadImage(url) {
  const image = new window.Image();
  await new Promise((resolve, reject) => { image.onload = resolve; image.onerror = reject; image.src = url; });
  return image;
}

const normalizeProfile = p => ({ ...p, description: p.description || "", format: p.format === "WEBP" ? "WebP" : p.format });

const SESSION_KEY = "mediaprep.access_token";

function App() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [startupError, setStartupError] = useState("");
  useEffect(() => {
    let cancelled = false;
    async function restore() {
      try {
        const token = sessionStorage.getItem(SESSION_KEY);
        if (token) {
          const { user } = await authApi.me(token);
          if (!cancelled) setSession({ token, user });
        }
      } catch (error) {
        if (!cancelled) {
          if (error.status === 401) sessionStorage.removeItem(SESSION_KEY);
          else setStartupError("Could not verify your session. Reload to retry.");
        }
      } finally { if (!cancelled) setChecking(false); }
    }
    restore();
    return () => { cancelled = true; };
  }, []);
  const signIn = ({ access_token, user }) => {
    sessionStorage.setItem(SESSION_KEY, access_token);
    setSession({ token: access_token, user });
  };
  const signOut = async () => {
    try { await authApi.logout(session.token); }
    catch (error) { if (error.status !== 401) throw error; }
    sessionStorage.removeItem(SESSION_KEY);
    setSession(null);
  };
  if (checking || startupError) return <div className="dashboard"><h2>MediaPrep Studio</h2><p role="status">{startupError || "Checking your session…"}</p></div>;
  return <Workspace key={session?.user.id || "guest"} user={session?.user} token={session?.token} onExpired={() => { sessionStorage.removeItem(SESSION_KEY); setSession(null); }} onSignIn={signIn} onSignOut={signOut}/>;
}

function ProjectCover({ asset }) {
  const [failed, setFailed] = useState(false);
  return asset && !failed ? <img src={asset.url} alt={asset.name} onError={() => setFailed(true)}/> : <FolderOpen size={48} color="#2A8C82"/>;
}

function ProjectUpload({ onUpload, busy }) {
  const input = useRef(null);
  const [dragging, setDragging] = useState(false);
  return <div className="preparation-panel project-add-panel">
    <h3>Add Images</h3>
    <p>Originals and saved processed versions are stored in your account.</p>
    <div className={`upload-area project-dropzone${dragging ? ' is-dragging' : ''}`}
      onDragOver={e => { e.preventDefault(); if (!busy) { e.dataTransfer.dropEffect = 'copy'; setDragging(true); } }}
      onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
      onDrop={e => { e.preventDefault(); setDragging(false); if (!busy) onUpload(Array.from(e.dataTransfer.files)); }}>
      <UploadCloud size={38} aria-hidden="true"/>
      <h3>Drag and drop your images here</h3>
      <p>or browse files on your computer</p>
      <input ref={input} type="file" hidden multiple accept="image/jpeg,image/png,image/webp" onChange={e => { const files = Array.from(e.target.files); e.target.value = ''; onUpload(files); }}/>
      <button type="button" className="primary-button project-browse-button" disabled={busy} onClick={() => input.current?.click()}><UploadCloud size={17} aria-hidden="true"/> Upload Images</button>
      <span>JPG, PNG or WebP · Max. 20 MB per image</span>
    </div>
  </div>;
}

function ProjectCards({ items, onOpen, onEdit, onDelete, onUpload }) {
  return <div className="projects-grid">{items.map(p => <article className="project-card" key={p.id}>
    <div className="project-image project-cover"><ProjectCover key={p.assets[0]?.url || 'empty'} asset={p.assets[0]}/></div>
    <div className="project-info"><h3>{p.name}</h3><p>{p.description || 'No description'}</p><div className="project-meta"><span>{p.assets.length} images</span><span>{p.assets.reduce((n,a)=>n+a.versions.length,0)} processed</span></div>
    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:16}}><button className="primary-button" onClick={()=>onOpen(p)}>Open Project</button><label className="secondary-button project-upload-button">Upload Images<input type="file" multiple accept="image/jpeg,image/png,image/webp" aria-label={`Upload images to ${p.name}`} onChange={e=>onUpload(e,p.id)}/></label><button className="secondary-button" onClick={()=>onEdit(p)}>Edit</button><button className="secondary-button delete-button" onClick={()=>onDelete(p)}>Delete</button></div></div></article>)}</div>;
}

function StudioDialog({ dialog, onResolve }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    const previous = document.activeElement;
    element.showModal();
    return () => { element.close(); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  return <dialog ref={ref} className="studio-dialog" aria-labelledby="studio-dialog-title" aria-describedby="studio-dialog-message" onCancel={event => { event.preventDefault(); onResolve(false); }}>
    <div className="studio-dialog-brand">MEDIAPREP STUDIO</div>
    <div className={`studio-dialog-symbol ${dialog.kind}`} aria-hidden="true">{dialog.kind === 'danger' ? '!' : dialog.kind === 'warning' ? '!' : 'i'}</div>
    <h2 id="studio-dialog-title">{dialog.title}</h2>
    <p id="studio-dialog-message">{dialog.message}</p>
    <div className="studio-dialog-actions">
      {dialog.confirm && <button type="button" className="secondary-button" autoFocus onClick={() => onResolve(false)}>Cancel</button>}
      <button type="button" className={`primary-button ${dialog.kind === 'danger' ? 'studio-danger-button' : ''}`} autoFocus={!dialog.confirm} onClick={() => onResolve(true)}>{dialog.label}</button>
    </div>
  </dialog>;
}

function Workspace({ user, token, onExpired, onSignIn, onSignOut }) {
  const [dialog, setDialog] = useState(null);
  const dialogResolver = useRef(null);
  useEffect(() => () => { dialogResolver.current?.(false); dialogResolver.current = null; }, []);
  const ask = (message, title, label, kind = 'warning') => new Promise(resolve => {
    if (dialogResolver.current) { resolve(false); return; }
    dialogResolver.current = resolve;
    setDialog({message, title, label, kind, confirm:true});
  });
  const notify = message => {
    if (!dialogResolver.current) setDialog({message, title:'Check your input', label:'OK', kind:'info', confirm:false});
  };
  const resolveDialog = answer => {
    const resolve = dialogResolver.current;
    dialogResolver.current = null;
    setDialog(null);
    resolve?.(answer);
  };

  const ownedUrls = useRef(new Set());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    const urls = ownedUrls.current;
    return () => { mounted.current = false; urls.forEach(url => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);
  const makeUrl = blob => {
    const url = URL.createObjectURL(blob);
    if (mounted.current) ownedUrls.current.add(url);
    else URL.revokeObjectURL(url);
    return url;
  };
  const [activePage, setActivePage] = useState("dashboard");
  const [authNotice, setAuthNotice] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const avatar = user ? user.name.trim().slice(0, 1).toUpperCase() : "G";
  const openAccountPage = page => { if (!authBusy) { setAuthNotice(""); setActivePage(page); } };
  const submitAccountForm = async event => {
    event.preventDefault();
    if (authBusy) return;
    const data = new FormData(event.currentTarget);
    if (activePage === "register" && data.get("password") !== data.get("confirmPassword")) {
      setAuthNotice("Passwords do not match."); return;
    }
    setAuthBusy(true); setAuthNotice("");
    try {
      const credentials = { email: data.get("email"), password: data.get("password") };
      const result = activePage === "register" ? await authApi.register({ ...credentials, name: data.get("name") }) : await authApi.login(credentials);
      onSignIn(result);
    } catch (error) { setAuthNotice(error.message); }
    finally { setAuthBusy(false); }
  };
  const logout = async () => {
    if (authBusy || isPreparing || projectBusy || profileBusy || batchBusy || zipBusy || editBusy) return;
    const originalProject = projects.find(p => p.id === projectForm?.id);
    const originalGroup = groups.find(g => g.name === groupForm?.original);
    const originalProfile = profiles.find(p => p.id === editingProfileId);
    const changed = (form, original, fields) => Boolean(form && fields.some(key => String(form[key] ?? '') !== String(original?.[key] ?? '')));
    const profileBaseline = originalProfile ? {...originalProfile, height: originalProfile.height ?? 'Auto'} : {name:'', description:'', width:'', height:'', format:'JPG', quality:85};
    const hasUnsavedChanges = changed(projectForm, originalProject, ['name','description']) ||
      changed(groupForm, originalGroup, ['name','description']) ||
      (isCreatingProfile && changed(profileForm, profileBaseline, ['name','description','width','height','format','quality'])) ||
      Boolean(preparedImage && !preparedImage.downloadRequested) ||
      Boolean(batch?.results.some(r => r.blob && !r.savedId && !r.downloadRequested));
    if (hasUnsavedChanges && !(await ask("Sign out? Unsaved workspace changes will be discarded.", "Sign out", "Sign Out", "warning"))) return;
    setAuthBusy(true); setAuthNotice("");
    try { await onSignOut(); }
    catch (error) { setAuthNotice(error.message); }
    finally { setAuthBusy(false); }
  };
  const [selectedProfileGroup, setSelectedProfileGroup] = useState(null);
  const [isCreatingProfile, setIsCreatingProfile] = useState(false);
  const [groups, setGroups] = useState(token ? [] : [
    { name: "IZZI", description: "Image profiles for the IZZI platform." },
    { name: "Social Media", description: "Profiles for Instagram, Facebook, LinkedIn and more." },
    { name: "My Custom Profiles", description: "Create and manage your own image specifications." },
  ]);
  const [groupForm, setGroupForm] = useState(null);
  const [profiles, setProfiles] = useState(() => token ? [] : [
    ["Instagram Square Post", 1080, 1080],
    ["Instagram Portrait Post", 1080, 1350],
    ["Instagram Story / Reel", 1080, 1920],
    ["Facebook Landscape Post", 1200, 630],
    ["LinkedIn Landscape Post", 1200, 627],
    ["YouTube Thumbnail", 1280, 720],
  ].map(([name, width, height], i) => ({ id: i + 1, group: "Social Media", name, width, height, description: "Suggested social media dimensions.", format: "JPG", quality: 85 })).concat([[776, 446, "D’n’d Background (adjustable height), Image, Image Compare, Image Puzzle, Object Slider, True-False (alternative)."], [776, 350, "Clickable-string, Fill in, Multi Choice, True-False."], [776, 320, "Fill in and Multi Choice (long text)."], [500, 500, "Clickable-string, D’n’d Items, Go to Page, Memory Items."], [500, 400, "Clickable (image + one word)."], [500, 350, "Go to Page."], [500, 250, "Go to Page."], [500, 226, "Matching Items."], [776, 378, "Flipcard (horizontal, image only)."], [495, 378, "Flipcard (horizontal, image + text)."], [1000, 574, "Gallery."], [600, 600, "Header Featured Image."], [1650, 800, "Hero Image (title, module or unit opening image)."], [776, null, "Hotspot (proportional height)."]] .map(([width,height,description],i)=>({id:`izzi-${i}`,group:"IZZI",name:`${width} × ${height ?? "Auto"}`,width,height,description,format:"JPG",quality:85}))));
  const [editingProfileId, setEditingProfileId] = useState(null);
  const [profileForm, setProfileForm] = useState({
    name: "",
    description: "",
    width: "",
    height: "",
    format: "JPG",
    quality: 85,
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const fileInputRef = useRef(null);
  const [selectedProfileId, setSelectedProfileId] = useState("");
  const [preparationScope, setPreparationScope] = useState("single");
  const selectedProfile = profiles.find(
    (profile) => preparationScope === "single" && String(profile.id) === selectedProfileId,
  );

  const [cropMode, setCropMode] = useState("crop");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [preparedImage, setPreparedImage] = useState(null);
  const [isPreparing, setIsPreparing] = useState(false);
  const [preparationError, setPreparationError] = useState("");

  const [projects, setProjects] = useState([]);
  const [projectLoad, setProjectLoad] = useState(token ? "loading" : "ready");
  const [projectRetry, setProjectRetry] = useState(0);
  const [projectError, setProjectError] = useState("");
  const [projectBusy, setProjectBusy] = useState(false);
  const projectLock = useRef(false);
  const [projectId, setProjectId] = useState(null);
  const [projectForm, setProjectForm] = useState(null);
  const [sourceAsset, setSourceAsset] = useState(null);
  const currentProject = projects.find(p => p.id === projectId);
  const [batchSelection, setBatchSelection] = useState({});
  const [batch, setBatch] = useState(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const batchStop = useRef(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipError, setZipError] = useState('');
  const [batchEdit, setBatchEdit] = useState(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');
  const editArea = useRef(null);
  const editProfile = profiles.find(p => String(p.id) === String(batchEdit?.profileId || batch?.profileId));
  const editAsset = batch?.groupMode ? batch.source : currentProject?.assets.find(a => a.id === batchEdit?.assetId);
  const groupProfiles = batch?.groupMode ? profiles.filter(p => p.group === batch.groupName) : [];
  const batchProjectId = batch?.groupMode ? batch.projectId : currentProject?.id;
  const canSaveBatch = Boolean(token && batchProjectId && projects.some(p => p.id === batchProjectId && (!batch?.groupMode || p.assets.some(a => a.id === batch.source.id))));
  const openBatchEdit = r => {
    editArea.current = null;
    setEditError('');
    setBatchEdit({resultId:r.resultId, profileId:r.profileId, assetId:r.assetId, mode:r.mode || batch.mode, crop:r.crop || {x:0,y:0}, zoom:r.zoom || 1});
  };
  const applyBatchEdit = async () => {
    if (!editAsset || !editProfile || editBusy || (batchEdit.mode === 'crop' && !editArea.current)) return;
    setEditBusy(true);
    setEditError('');
    try {
      const image = await loadImage(editAsset.url);
      const area = editArea.current;
      const scale = batchEdit.mode === 'crop' ? Math.max(editProfile.width/area.width, editProfile.height/area.height) : Math.min(editProfile.width/image.naturalWidth, editProfile.height/image.naturalHeight);
      if (scale > 1.001 && !(await ask('This image area requires upscaling. Continue?', "Upscaling required", "Continue", "warning"))) return;
      const blob = await renderImage(image, editProfile, batchEdit.mode, area);
      const old = batch.results.find(r => r.resultId === batchEdit.resultId);
      const ext = {JPG:'jpg',PNG:'png',WebP:'webp'}[editProfile.format];
      const result = {resultId:old.resultId, profileId:editProfile.id, profileName:editProfile.name, assetId:editAsset.id, name:`${editAsset.name.replace(/\.[^/.]+$/, '')}-${editProfile.width}x${editProfile.height}.${ext}`, status:'Processed', blob, url:makeUrl(blob), size:blob.size, type:blob.type, width:editProfile.width, height:editProfile.height, mode:batchEdit.mode, crop:batchEdit.crop, zoom:batchEdit.zoom, adjusted:true};
      if (old?.url) URL.revokeObjectURL(old.url);
      setBatch(prev => ({...prev,results:prev.results.map(r => r.resultId === result.resultId ? result : r)}));
      setBatchEdit(null);
    } catch {
      setEditError('Could not prepare this image. Please try again.');
    } finally { setEditBusy(false); }
  };
  const selectedAssets = currentProject?.assets.filter(a => (batchSelection[currentProject.id] || []).includes(a.id)) || [];
  const selectAssets = ids => setBatchSelection(prev => ({...prev, [projectId]: ids}));
  const closeBatch = async (returnToProject = false) => {
    if (batchBusy || zipBusy || projectLock.current) return;
    if (!batch?.saved && batch?.results.some(r => r.blob && !r.savedId && !r.downloadRequested) && !(await ask("Discard unsaved batch results?", "Discard batch results", "Discard", "warning"))) return;
    setZipError('');
    batch?.results.forEach(r => { if (r.url) URL.revokeObjectURL(r.url); });
    setBatch(null);
    if (returnToProject === true && batch?.groupMode && canSaveBatch) {
      handleRemoveImage();
      setProjectId(batchProjectId);
      setProjectForm(null);
      setActivePage('projects');
    }
  };
  const saveBatch = () => {
    if (!canSaveBatch || batch.saved || zipBusy || projectLock.current) return;
    const pid = batchProjectId;
    return projectMutation(async () => {
      const failures = [];
      for (const r of batch.results.filter(r => r.blob && !r.savedId)) {
        if (!mounted.current) return;
        try {
          const {version} = await versionsApi.upload(token, r.assetId, r.blob, r.name);
          if (!mounted.current) return;
          appendVersion(pid, r.assetId, version, r.blob);
          setBatch(prev => ({...prev, results:prev.results.map(x => x.resultId === r.resultId ? {...x, savedId:version.id} : x)}));
        } catch (error) {
          if (error.status === 401) throw error;
          failures.push(`${r.name}: ${error.message}`);
        }
      }
      if (!mounted.current) return;
      if (failures.length) setProjectError(failures.join(' • '));
      else setBatch(prev => ({...prev, saved:true}));
    });
  };
  const downloadBatch = async () => {
    if (zipBusy) return;
    setZipBusy(true); setZipError('');
    try {
      const zip = new JSZip();
      const used = new Set();
      for (const r of batch.results.filter(r => r.blob)) {
        const base = r.name.replace(/[\\/]/g, '_');
        let name = base, n = 2;
        while (used.has(name.toLowerCase())) name = base.replace(/(\.[^.]+)$/, `-${n++}$1`);
        used.add(name.toLowerCase());
        zip.file(name, r.blob);
      }
      const blob = await zip.generateAsync({type:'blob', compression:'STORE'});
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url; link.download = batch.groupMode ? 'MediaPrep-profile-group.zip' : 'MediaPrep-batch.zip';
      document.body.appendChild(link); link.click(); link.remove();
      setBatch(prev => prev ? {...prev, results:prev.results.map(r => r.blob ? {...r, downloadRequested:true} : r)} : prev);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch { setZipError('Could not create ZIP. Please try again.'); }
    finally { setZipBusy(false); }
  };
  const backToProject = async () => {
    if (!sourceAsset || isPreparing) return;
    if (!(await ask('Return to the project? Unsaved image adjustments will be discarded.', "Return to project", "Return to Project", "warning"))) return;
    const pid = sourceAsset.projectId;
    handleRemoveImage();
    setProjectId(pid); setProjectForm(null); setActivePage('projects');
  };
  const runBatch = async () => {
    const profile = profiles.find(p => String(p.id) === String(batch.profileId));
    if (batchBusy || (batch.groupMode ? !groupProfiles.length : !profile || !currentProject)) return;
    const jobs = batch.groupMode ? groupProfiles.map(profile => ({asset:batch.source, profile})) : currentProject.assets.filter(a => batch.ids.includes(a.id)).map(asset => ({asset, profile}));
    batchStop.current = false;
    setBatchBusy(true);
    setBatch(prev => ({...prev, phase:'running', results:[], total:jobs.length}));
    try {
      for (const {asset, profile} of jobs) {
        if (batchStop.current) break;
        let result;
        try {
          const image = await loadImage(asset.url);
          const w = image.naturalWidth, h = image.naturalHeight;
          const target = dimensions(profile, image);
          const scale = Math.max(target.width/w, target.height/h);
          const cw = target.width/scale, ch = target.height/scale;
          const area = {x:(w-cw)/2,y:(h-ch)/2,width:cw,height:ch};
          const upscale = isAuto(profile) ? target.width/w : batch.mode === 'crop' ? scale : Math.min(profile.width/w,profile.height/h);
          if (upscale > 1.001 && batch.lowres === 'skip') {
            result = {assetId:asset.id,name:asset.name,status:'Skipped',reason:'Low resolution'};
          } else {
            const blob = await renderImage(image, profile, batch.mode, area);
            const ext = {JPG:'jpg',PNG:'png',WebP:'webp'}[profile.format];
            result = {assetId:asset.id,name:`${asset.name.replace(/\.[^/.]+$/, '')}-${target.width}x${target.height}.${ext}`,status:'Processed',blob,url:makeUrl(blob),size:blob.size,type:blob.type,width:target.width,height:target.height};
          }
        } catch {
          result = {assetId:asset.id,name:asset.name,status:'Failed',reason:'Image could not be processed'};
        }
        result = {...result, resultId:crypto.randomUUID(), profileId:profile.id, profileName:profile.name, autoHeight:isAuto(profile)};
        if (!mounted.current) return;
        setBatch(prev => ({...prev,results:[...prev.results,result]}));
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    } finally {
      setBatchBusy(false);
      setBatch(prev => ({...prev,phase:'review',stopped:batchStop.current}));
    }
  };

  const allAssets = projects.flatMap(p => p.assets);
  const allVersions = allAssets.flatMap(a => a.versions);
  const storage = [...allAssets, ...allVersions].reduce((sum, a) => sum + a.size, 0);
  const newProject = () => {
    if (!user) { openAccountPage("login"); return; }
    if (projectLoad !== "ready" || projectLock.current) return;
    setProjectError(""); setActivePage("projects"); setProjectId(null);
    setProjectForm({ id: null, name: "", description: "" });
  };
  const projectMutation = async action => {
    if (!token || projectLock.current || projectLoad !== "ready") return;
    projectLock.current = true; setProjectBusy(true); setProjectError("");
    try { await action(); }
    catch (error) {
      if (!mounted.current) return;
      if (error.status === 401) onExpired();
      else setProjectError(error.message);
    } finally { projectLock.current = false; if (mounted.current) setProjectBusy(false); }
  };
  const saveProject = event => {
    event.preventDefault();
    const name = projectForm.name.trim();
    if (!name) { setProjectError("Enter a project name."); return; }
    const id = projectForm.id;
    return projectMutation(async () => {
      const { project: saved } = await projectsApi.save(token, id, {name, description: projectForm.description.trim()});
      if (!mounted.current) return;
      setProjects(prev => id ? prev.map(p => p.id === id ? {...p, ...saved, description: saved.description || "", assets:p.assets} : p) : [{...saved, description:saved.description || "", assets:[]}, ...prev]);
      setProjectForm(null); setProjectId(null);
    });
  };
  const releaseAsset = a => { URL.revokeObjectURL(a.url); a.versions.forEach(v => URL.revokeObjectURL(v.url)); };
  const deleteProject = async p => {
    if (projectLock.current || !(await ask(`Delete ${p.name} and all its images?`, "Delete project", "Delete", "danger"))) return;
    return projectMutation(async () => {
      const result = await projectsApi.remove(token, p.id);
      if (!mounted.current) return;
      p.assets.forEach(releaseAsset);
      setProjects(prev => prev.filter(x => x.id !== p.id));
      setBatchSelection(prev => { const next = {...prev}; delete next[p.id]; return next; });
      if (sourceAsset?.projectId === p.id) setSourceAsset(null);
      setProjectId(null); setProjectForm(null);
      if (result?.warning) setProjectError(String(result.warning));
    });
  };
  const addProjectImages = (event, targetId = projectId) => {
    const files = Array.from(event.target.files);
    event.target.value = '';
    return uploadProjectFiles(files, targetId);
  };
  const uploadProjectFiles = (files, targetId = projectId) => {
    if (!files.length || !targetId) return;
    return projectMutation(async () => {
      const failures = [];
      for (const file of files) {
        if (!mounted.current) return;
        if (!['image/jpeg','image/png','image/webp'].includes(file.type) || file.size > 20*1024*1024) {
          failures.push(`${file.name}: Use JPG, PNG or WebP up to 20 MB.`); continue;
        }
        try {
          const {asset} = await assetsApi.upload(token, targetId, file);
          if (!mounted.current) return;
          const saved = {...asset, file, url:makeUrl(file), versions:[]};
          setProjects(prev => prev.map(p => p.id === targetId ? {...p, assets:[saved,...p.assets]} : p));
        } catch (error) {
          if (error.status === 401) throw error;
          failures.push(`${file.name}: ${error.message}`);
        }
      }
      if (!mounted.current) return;
      setProjectId(targetId); setProjectForm(null); setActivePage('projects');
      if (failures.length) setProjectError(failures.join(' • '));
    });
  };
  const deleteAsset = async (p, a) => {
    if (projectLock.current || !(await ask('Delete this image and its processed versions?', "Delete original image", "Delete", "danger"))) return;
    return projectMutation(async () => {
      const result = await assetsApi.remove(token, a.id);
      if (!mounted.current) return;
      releaseAsset(a);
      if (sourceAsset?.assetId === a.id) setSourceAsset(null);
      setBatchSelection(prev => ({...prev, [p.id]:(prev[p.id] || []).filter(id=>id!==a.id)}));
      setProjects(prev=>prev.map(x=>x.id===p.id?{...x,assets:x.assets.filter(y=>y.id!==a.id)}:x));
      if (result?.warning) setProjectError(String(result.warning));
    });
  };
  const prepareAsset = (p, a) => {
    if (isPreparing) return;
    handleImageSelect({target:{files:[a.file],value:''}});
    setSourceAsset({projectId:p.id, assetId:a.id}); setActivePage('image-preparation');
  };
  const appendVersion = (pid, aid, metadata, blob) => {
    const version = {...metadata, blob, url:makeUrl(blob), persisted:true};
    setProjects(prev => prev.map(p => p.id === pid ? {...p, assets:p.assets.map(a => a.id === aid ? {...a, versions:[...a.versions,version]} : a)} : p));
  };
  const saveVersion = () => {
    if (!preparedImage?.blob || !sourceAsset || projectLock.current) return;
    const {projectId:pid, assetId:aid} = sourceAsset;
    if (!projects.some(p => p.id === pid && p.assets.some(a => a.id === aid))) return;
    return projectMutation(async () => {
      const {version} = await versionsApi.upload(token, aid, preparedImage.blob, preparedImage.name);
      if (!mounted.current) return;
      appendVersion(pid, aid, version, preparedImage.blob);
      handleRemoveImage(); setProjectId(pid); setActivePage('projects');
    });
  };
  const deleteVersion = async (p, a, v) => {
    if (projectLock.current || !(await ask('Delete this processed version?', "Delete processed version", "Delete", "danger"))) return;
    return projectMutation(async () => {
      const result = await versionsApi.remove(token, v.id);
      if (!mounted.current) return;
      URL.revokeObjectURL(v.url);
      ownedUrls.current.delete(v.url);
      setProjects(prev => prev.map(x => x.id === p.id ? {...x, assets:x.assets.map(y => y.id === a.id ? {...y, versions:y.versions.filter(z => z.id !== v.id)} : y)} : x));
      if (result?.warning) setProjectError(String(result.warning));
    });
  };

  const handleImageSelect = (event) => {
    const file = event.target.files[0];
    if (!file || isPreparing) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) {
      notify('Choose a JPG, PNG or WebP image no larger than 20 MB.');
      event.target.value = '';
      return;
    }
    setSourceAsset(null);
    if (selectedImage?.url) URL.revokeObjectURL(selectedImage.url);
    clearPreparedImage();
    setCroppedAreaPixels(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setSelectedImage({ file, url: makeUrl(file), name: file.name, size: file.size, type: file.type });
    event.target.value = '';
  };

  const clearPreparedImage = () => {
    if (preparedImage?.url) URL.revokeObjectURL(preparedImage.url);
    setPreparedImage(null);
    setPreparationError('');
  };

  const handleRemoveImage = () => {
    if (isPreparing) return;
    setSourceAsset(null);
    if (selectedImage?.url) {
      URL.revokeObjectURL(selectedImage.url);
    }

    if (preparedImage?.url) {
      URL.revokeObjectURL(preparedImage.url);
    }

    setSelectedImage(null);
    setPreparedImage(null);
    setPreparationError("");
    setCroppedAreaPixels(null);
    setCrop({ x: 0, y: 0 });
    setZoom(1);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handlePrepareImage = async () => {
    if (!selectedImage || !selectedProfile) {
      return;
    }

    if (!isAuto(selectedProfile) && cropMode === "crop" && !croppedAreaPixels) {
      setPreparationError(
        "Please adjust the crop area before preparing the image.",
      );
      return;
    }

    setIsPreparing(true);
    setPreparationError("");

    try {
      const imageElement = new window.Image();

      await new Promise((resolve, reject) => {
        imageElement.onload = resolve;
        imageElement.onerror = reject;
        imageElement.src = selectedImage.url;
      });

      const target = dimensions(selectedProfile, imageElement);
      const upscale = isAuto(selectedProfile) ? target.width / imageElement.naturalWidth : cropMode === 'crop'
        ? Math.max(selectedProfile.width / croppedAreaPixels.width, selectedProfile.height / croppedAreaPixels.height)
        : Math.min(selectedProfile.width / imageElement.naturalWidth, selectedProfile.height / imageElement.naturalHeight);
      if (upscale > 1.001 && !(await ask('The selected image area is smaller than the target dimensions. Enlarging may reduce image quality. Continue?', "Upscaling required", "Continue", "warning"))) return;
      const blob = await renderImage(imageElement, selectedProfile, cropMode, croppedAreaPixels);
      if (preparedImage?.url) {
        URL.revokeObjectURL(preparedImage.url);
      }

      const extension =
        blob.type === "image/jpeg"
          ? "jpg"
          : blob.type === "image/webp"
            ? "webp"
            : "png";

      const originalName = selectedImage.name.replace(/\.[^/.]+$/, "");

      setPreparedImage({
        blob,
        url: makeUrl(blob),
        name: `${originalName}-${target.width}x${target.height}.${extension}`,
        size: blob.size,
        type: blob.type,
        width: selectedProfile.width,
        height: target.height,
      });
    } catch (error) {
      setPreparationError(error instanceof Error ? error.message : "Something went wrong while preparing the image.");
    } finally {
      setIsPreparing(false);
    }
  };

  const [profileLoad, setProfileLoad] = useState(token ? "loading" : "ready");
  const [profileRetry, setProfileRetry] = useState(0);
  const [profileError, setProfileError] = useState("");
  const profileLock = useRef(false);
  const [profileBusy, setProfileBusy] = useState(false);
  const expiredRef = useRef(onExpired);
  useEffect(() => { expiredRef.current = onExpired; }, [onExpired]);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    Promise.all([profilesApi.groups(token), profilesApi.list(token)]).then(([g, p]) => {
      if (cancelled) return;
      setGroups(g.groups);
      setProfiles(p.profiles.map(normalizeProfile));
      setProfileLoad("ready");
    }).catch(error => {
      if (cancelled) return;
      if (error.status === 401) expiredRef.current();
      else { setProfileError(error.message); setProfileLoad("error"); }
    });
    return () => { cancelled = true; };
  }, [token, profileRetry]);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    const controller = new AbortController();
    const urls = ownedUrls.current;
    const created = [];
    let committed = false;
    const localUrl = blob => {
      if (cancelled) throw new Error('Loading cancelled.');
      const url = URL.createObjectURL(blob);
      created.push(url); urls.add(url); return url;
    };
    const cleanup = () => { for (const url of created) { URL.revokeObjectURL(url); urls.delete(url); } };
    async function loadProjects() {
      try {
        const {projects: saved} = await projectsApi.list(token);
        const loaded = [];
        for (const p of saved) {
          if (cancelled) return;
          const {assets} = await assetsApi.list(token, p.id, controller.signal);
          const hydrated = [];
          for (const a of assets) {
            const blob = await assetsApi.file(token, a.id, controller.signal);
            const versions = [];
            for (const v of a.versions || []) {
              const versionBlob = await assetsApi.versionFile(token, v.id, controller.signal);
              versions.push({...v, blob:versionBlob, url:localUrl(versionBlob), persisted:true});
            }
            hydrated.push({...a, file:new File([blob],a.name,{type:a.type}), url:localUrl(blob), versions});
          }
          loaded.push({...p, description:p.description || '', assets:hydrated});
        }
        if (cancelled) return;
        committed = true;
        setProjects(loaded); setProjectLoad('ready');
      } catch (error) {
        cleanup();
        if (cancelled) return;
        if (error.status === 401) expiredRef.current();
        else { setProjectError(error.message); setProjectLoad('error'); }
      }
    }
    loadProjects();
    return () => { cancelled = true; controller.abort(); if (!committed) cleanup(); };
  }, [token, projectRetry]);
  const profileMutation = async action => {
    if (profileLock.current || profileLoad !== "ready") return;
    profileLock.current = true; setProfileBusy(true); setProfileError("");
    try { await action(); }
    catch (error) {
      if (!mounted.current) return;
      if (error.status === 401) onExpired();
      else setProfileError(error.message);
    } finally { profileLock.current = false; if (mounted.current) setProfileBusy(false); }
  };

  const saveGroup = (event) => {
    event.preventDefault();
    const name = groupForm.name.trim();
    if (!name || groups.some(g => g.name !== groupForm.original && g.name.toLowerCase() === name.toLowerCase())) {
      notify("Enter a unique group name.");
      return;
    }
    const group = { name, description: groupForm.description.trim() };
    if (token) {
      const original = groupForm.original;
      const id = groups.find(g => g.name === original)?.id;
      return profileMutation(async () => {
        const { group: saved } = await profilesApi.saveGroup(token, id, group);
        setGroups(prev => id ? prev.map(g => g.id === id ? saved : g) : [...prev, saved]);
        if (id) setProfiles(prev => prev.map(p => p.group_id === id ? {...p, group: saved.name} : p));
        setGroupForm(null);
      });
    }
    if (groupForm.original !== null) {
      setGroups(prev => prev.map(g => g.name === groupForm.original ? group : g));
      setProfiles(prev => prev.map(p => p.group === groupForm.original ? { ...p, group: name } : p));
    } else {
      setGroups(prev => [...prev, group]);
    }
    setGroupForm(null);
  };

  const deleteGroup = async (name) => {
    const count = profiles.filter(p => p.group === name).length;
    if (!(await ask(`Delete "${name}" and its ${count} profiles? This cannot be undone.`, "Delete profile group", "Delete", "danger"))) return;
    if (token) return profileMutation(async () => {
      await profilesApi.deleteGroup(token, groups.find(g => g.name === name).id);
      removeGroupLocally(name);
    });
    removeGroupLocally(name);
  };
  const removeGroupLocally = name => {
    setGroups(prev => prev.filter(g => g.name !== name));
    setProfiles(prev => prev.filter(p => p.group !== name));
    if (selectedProfile?.group === name) {
      setSelectedProfileId("");
      clearPreparedImage();
    }
    setGroupForm(null);
  };

  const duplicateProfile = (profile) => {
    if (token) return profileMutation(async () => {
      const { profile: saved } = await profilesApi.duplicate(token, profile.id);
      setProfiles(prev => [...prev, normalizeProfile(saved)]);
    });
    setProfiles(prev => [...prev, { ...profile, id: crypto.randomUUID(), name: `${profile.name} (Copy)` }]);
  };

  const handleProfileChange = (event) => {
    const { name, value } = event.target;

    setProfileForm((previousForm) => ({
      ...previousForm,
      [name]: value,
    }));
  };

  const handleCreateProfile = () => {
    if (!profileForm.name.trim()) {
      notify("Please enter a profile name.");
      return;
    }

    const autoHeight = profileForm.height === "Auto";
    if (
      !profileForm.width ||
      (!autoHeight && (!profileForm.height ||
      Number(profileForm.height) <= 0 ||
      !Number.isInteger(Number(profileForm.height)) ||
      Number(profileForm.height) > 8192 ||
      Number(profileForm.width) * Number(profileForm.height) > 32000000)) ||
      Number(profileForm.width) <= 0 || !Number.isInteger(Number(profileForm.width)) || Number(profileForm.width) > 8192
    ) {
      notify("Enter whole pixel dimensions up to 8192 per side and 32 megapixels total.");
      return;
    }

    if (token) return profileMutation(async () => {
      const group_id = groups.find(g => g.name === selectedProfileGroup).id;
      const { profile: saved } = await profilesApi.saveProfile(token, editingProfileId, {
        group_id, name: profileForm.name.trim(), description: profileForm.description.trim(),
        width: Number(profileForm.width), height: autoHeight ? null : Number(profileForm.height),
        format: profileForm.format.toUpperCase(), quality: Number(profileForm.quality),
      });
      setProfiles(prev => editingProfileId !== null ? prev.map(p => p.id === editingProfileId ? normalizeProfile(saved) : p) : [...prev, normalizeProfile(saved)]);
      if (String(editingProfileId) === selectedProfileId) { clearPreparedImage(); setCroppedAreaPixels(null); }
      handleCancelProfileForm();
    });
    if (editingProfileId !== null) {
      setProfiles((previousProfiles) =>
        previousProfiles.map((profile) =>
          profile.id === editingProfileId
            ? {
                ...profile,
                name: profileForm.name,
                description: profileForm.description,
                width: Number(profileForm.width),
                height: autoHeight ? null : Number(profileForm.height),
                format: profileForm.format,
                quality: Number(profileForm.quality),
              }
            : profile,
        ),
      );
    } else {
      const newProfile = {
        id: crypto.randomUUID(),
        group: selectedProfileGroup,
        name: profileForm.name,
        description: profileForm.description,
        width: Number(profileForm.width),
        height: autoHeight ? null : Number(profileForm.height),
        format: profileForm.format,
        quality: Number(profileForm.quality),
      };

      setProfiles((previousProfiles) => [...previousProfiles, newProfile]);
    }

    setProfileForm({
      name: "",
      description: "",
      width: "",
      height: "",
      format: "JPG",
      quality: 85,
    });

    setEditingProfileId(null);
    setIsCreatingProfile(false);
  };

  const handleEditProfile = (profile) => {
    setProfileForm({
      name: profile.name,
      description: profile.description,
      width: String(profile.width),
      height: String(profile.height ?? "Auto"),
      format: profile.format,
      quality: profile.quality,
    });

    setEditingProfileId(profile.id);
    setIsCreatingProfile(true);
  };

  const handleCancelProfileForm = () => {
    setProfileForm({
      name: "",
      description: "",
      width: "",
      height: "",
      format: "JPG",
      quality: 85,
    });

    setEditingProfileId(null);
    setIsCreatingProfile(false);
  };

  const handleDeleteProfile = async (profileId) => {
    const confirmed = (await ask("Are you sure you want to delete this profile?", "Delete profile", "Delete", "danger"));

    if (!confirmed) {
      return;
    }

    if (token) return profileMutation(async () => {
      await profilesApi.deleteProfile(token, profileId);
      removeProfileLocally(profileId);
    });
    removeProfileLocally(profileId);
  };
  const removeProfileLocally = profileId => {
    setProfiles((previousProfiles) =>
      previousProfiles.filter((profile) => profile.id !== profileId),
    );
    if (selectedProfileId === String(profileId)) {
      setSelectedProfileId("");
      clearPreparedImage();
    }
  };

  return (
    <div className="app-layout">
      {dialog && <StudioDialog dialog={dialog} onResolve={resolveDialog}/>}
      {/* Lijeva navigacija */}
      <aside className="sidebar" inert={profileBusy || projectBusy || batch ? true : undefined}>
        <div className="brand">
          <h2>MediaPrep</h2>
          <span>STUDIO</span>
        </div>

        <nav className="navigation">
          <a
            href="#"
            className={`nav-link ${activePage === "dashboard" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("dashboard");
            }}
          >
            <LayoutDashboard size={19} strokeWidth={1.8} />
            <span>Dashboard</span>
          </a>

          <a
            href="#"
            className={`nav-link ${activePage === "projects" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              if (!user) { openAccountPage("login"); return; }
              setActivePage("projects");
              setProjectId(null); setProjectForm(null);
            }}
          >
            <FolderOpen size={19} strokeWidth={1.8} />
            <span>My Projects</span>
          </a>

          <a
            href="#"
            className={`nav-link ${activePage === "profiles" ? "active" : ""}`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("profiles");
            }}
          >
            <SlidersHorizontal size={19} strokeWidth={1.8} />
            <span>Image Profiles</span>
          </a>
          <a
            href="#"
            className={`nav-link ${
              activePage === "image-preparation" ? "active" : ""
            }`}
            onClick={(event) => {
              event.preventDefault();
              setActivePage("image-preparation");
            }}
          >
            <Image size={19} strokeWidth={1.8} />
            <span>Image Preparation</span>
          </a>
        </nav>

        <div className="sidebar-bottom">
          <a href="#" className={`nav-link ${activePage === "settings" ? "active" : ""}`} onClick={event => {event.preventDefault(); openAccountPage("settings");}}>
            <Settings size={19} strokeWidth={1.8} />
            <span>Settings</span>
          </a>

          <div className="sidebar-divider"></div>

          <a href="#" className="sidebar-user" style={{textDecoration:"none",color:"inherit"}} onClick={event => {event.preventDefault(); openAccountPage("account");}}>
            <div className="sidebar-avatar">{avatar}</div>

            <div className="sidebar-user-info">
              <strong>My Account</strong>
              <small>{user ? user.name : "Guest workspace"}</small>
            </div>
          </a>

          <div className="sidebar-version">MediaPrep Studio · Version 1.0</div>
        </div>
      </aside>

      {/* Glavni dio aplikacije */}
      <main className="main-content">
        <header className="topbar" inert={profileBusy || projectBusy || batch ? true : undefined}>
          <div>
            <span className="breadcrumb">Workspace / {({dashboard: "Dashboard", projects: "My Projects", profiles: "Image Profiles", "image-preparation": "Image Preparation", account: "My Account", settings: "Settings", login: "Login", register: "Register"})[activePage]}</span>
          </div>

          <a href="#" className="user-profile" style={{textDecoration:"none",color:"inherit"}} onClick={event => {event.preventDefault(); openAccountPage("account");}}>
            <span>My Account</span>
            <div className="avatar">{avatar}</div>
          </a>
        </header>

        {activePage === "settings" && <section className="dashboard"><div className="welcome-section"><div><h1>Settings</h1><p>Personalize your MediaPrep Studio experience.</p></div></div><div className="preparation-panel settings-roadmap"><h3>Coming in a future release</h3><p>These features are planned and are not yet available.</p>{[[SlidersHorizontal,"Image Processing Preferences","Default format, quality and processing mode."],[Palette,"Appearance","Light and dark interface themes."],[Languages,"Language","Multilingual user interface."],[ShieldCheck,"Account Security","Password management and security preferences."]].map(([Icon,title,description])=><div className="roadmap-item" key={title}><Icon size={24} aria-hidden="true"/><div><h3>{title}</h3><p>{description}</p></div></div>)}<p>Persistent user preferences are planned for a future development phase.</p></div></section>}
        {(["account", "login", "register"].includes(activePage)) && (
          <section className="dashboard">
            <div className="welcome-section">
              <div><h1>{{account:"My Account",settings:"Settings",login:"Login",register:"Create Account"}[activePage]}</h1>
              <p>Manage your MediaPrep Studio account.</p></div>
            </div>
            <div className="profile-form" style={{background:"white",padding:24,borderRadius:12,border:"1px solid #DCE4EA"}}>
              <p style={{margin:0,color:"#64748B"}}>{user ? "Signed in. Profiles, projects, original images and saved processed versions are stored in your account." : "Guest mode — prepare and download images. Sign in to access projects. Temporary changes are not saved."}</p>
              {activePage === "account" ? <>
                <h3 style={{margin:0,color:"#173B56"}}>Account status</h3>
                <p style={{margin:0}}>{user ? `${user.name} · ${user.email}` : "Not signed in"}</p>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {!user && <button className="primary-button" onClick={()=>openAccountPage("login")}>Login</button>}
                  {!user && <button className="secondary-button" onClick={()=>openAccountPage("register")}>Register</button>}
                  {user && <button className="secondary-button" disabled={authBusy} onClick={logout}>Logout</button>}
                </div>
                {authNotice && <p role="alert">{authNotice}</p>}

              </> : <form className="profile-form" style={{marginTop:0}} key={activePage} onSubmit={submitAccountForm}>
                {activePage === "register" && <div className="form-group"><label htmlFor="account-name">Full name</label><input id="account-name" name="name" autoComplete="name" required maxLength={120}/></div>}
                <div className="form-group"><label htmlFor="account-email">Email</label><input id="account-email" name="email" type="email" autoComplete="email" required/></div>
                <div className="form-group"><label htmlFor="account-password">Password</label><input id="account-password" name="password" type="password" autoComplete={activePage === "register" ? "new-password" : "current-password"} required minLength={activePage === "register" ? 8 : undefined}/></div>
                {activePage === "register" && <div className="form-group"><label htmlFor="account-confirm">Confirm password</label><input id="account-confirm" name="confirmPassword" type="password" autoComplete="new-password" required minLength={8}/></div>}
                <button className="primary-button" type="submit" disabled={authBusy}>{authBusy ? "Please wait…" : activePage === "login" ? "Login" : "Register"}</button>
                {authNotice && <p role="status" style={{margin:0,color:"#173B56"}}>{authNotice}</p>}
                <button className="secondary-button" type="button" onClick={()=>openAccountPage(activePage === "login" ? "register" : "login")}>{activePage === "login" ? "Create an account" : "Already have an account? Login"}</button>
                <button className="secondary-button" type="button" onClick={()=>openAccountPage("account")}>Back to My Account</button>
              </form>}
            </div>
          </section>
        )}

        {token && ["dashboard", "projects"].includes(activePage) && projectLoad !== "ready" && <section className="dashboard"><p role="status">{projectLoad === "loading" ? "Loading saved projects…" : projectError}</p>{projectLoad === "error" && <button className="secondary-button" onClick={() => {setProjectError(""); setProjectLoad("loading"); setProjectRetry(n => n + 1);}}>Retry loading projects</button>}</section>}
        {projectBusy && <section className="dashboard"><p role="status">Saving changes…</p></section>}
        {projectLoad === "ready" && projectError && ["dashboard", "projects", "image-preparation"].includes(activePage) && <section className="dashboard"><p role="alert">{projectError}</p></section>}
        {activePage === "dashboard" && projectLoad === "ready" && (
          <section className="dashboard" inert={projectBusy || batch ? true : undefined} aria-busy={projectBusy}>
            <div className="welcome-section">
              <div>
                <h1>Welcome to MediaPrep Studio</h1>
                <p>Prepare, organize and optimize your images.</p>
              </div>

              {projects.length > 0 && !projectForm && <button className="primary-button" onClick={newProject}>+ New Project</button>}
            </div>

            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon"><FolderOpen size={22} aria-hidden="true"/></div>
                <div className="stat-label">Total Projects</div>
                <div className="stat-value">{projects.length}</div>
                <div className="stat-note">Projects created</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon"><Images size={22} aria-hidden="true"/></div>
                <div className="stat-label">Total Images</div>
                <div className="stat-value">{allAssets.length}</div>
                <div className="stat-note">Images uploaded</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon"><CheckCircle size={22} aria-hidden="true"/></div>
                <div className="stat-label">Processed Images</div>
                <div className="stat-value">{allVersions.length}</div>
                <div className="stat-note">Successfully processed</div>
              </div>

              <div className="stat-card">
                <div className="stat-icon"><HardDrive size={22} aria-hidden="true"/></div>
                <div className="stat-label">Storage Used</div>
                <div className="stat-value">{(storage / 1048576).toFixed(1)} MB</div>
                <div className="stat-note">Total storage</div>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Recent Projects</h2>
                <p className="section-description">
                  Your latest image preparation projects
                </p>
              </div>
              <span>{projects.length} {projects.length === 1 ? "project" : "projects"}</span>
            </div>
            {projects.length ? <ProjectCards items={projects.slice(0,3)} onOpen={p=>{setProjectId(p.id);setProjectForm(null);setActivePage("projects");}} onEdit={p=>{setActivePage("projects");setProjectId(p.id);setProjectForm({id:p.id,name:p.name,description:p.description});}} onDelete={deleteProject} onUpload={addProjectImages}/> : <div className="empty-state"><div className="empty-icon"><FolderOpen size={28} aria-hidden="true"/></div><h3>No projects yet</h3><p>{user ? "Create your first project to organize your images." : "Sign in to create and save projects. You can prepare and download images as a guest."}</p><button className="primary-button" onClick={newProject}>Create your first project</button></div>}
          </section>
        )}
        {user && activePage === "projects" && projectLoad === "ready" && <section className="dashboard" inert={projectBusy || batch ? true : undefined} aria-busy={projectBusy}>
          <div className="welcome-section"><div><h1>{currentProject ? currentProject.name : 'My Projects'}</h1><p>{currentProject ? currentProject.description : 'Manage and organize your image preparation projects.'}</p></div>{projects.length > 0 && !projectForm && !currentProject && <button className="primary-button" onClick={newProject}>+ New Project</button>}</div>
          {projectForm ? <form className="profile-form centered-form" onSubmit={saveProject}><h2>{projectForm.id ? 'Edit Project' : 'New Project'}</h2><div className="form-group"><label htmlFor="project-name">Project Name</label><input id="project-name" required maxLength={100} value={projectForm.name} onChange={e=>setProjectForm({...projectForm,name:e.target.value})}/></div><div className="form-group"><label htmlFor="project-description">Description</label><textarea id="project-description" maxLength={2000} value={projectForm.description} onChange={e=>setProjectForm({...projectForm,description:e.target.value})}/></div><div className="form-actions"><button className="primary-button" type="submit">Save Project</button><button className="secondary-button" type="button" onClick={()=>setProjectForm(null)}>Cancel</button></div></form> : currentProject ? <>
          <div className="section-heading"><button className="project-back-button" onClick={()=>setProjectId(null)}><ArrowLeft size={17} aria-hidden="true"/> Back to Projects</button><span>{currentProject.assets.length} images</span></div>
          <ProjectUpload busy={projectBusy} onUpload={files => uploadProjectFiles(files, currentProject.id)}/>
          {!currentProject.assets.length && <div className="empty-state"><h3>No images yet</h3><p>Add images to start preparing them.</p></div>}
          {currentProject.assets.length > 0 && <div className="batch-toolbar">
            <div className="batch-selection-actions"><button className="secondary-button" disabled={selectedAssets.length === currentProject.assets.length} onClick={()=>selectAssets(currentProject.assets.map(a=>a.id))}>Select All</button><button className="secondary-button" disabled={!selectedAssets.length} onClick={()=>selectAssets([])}>Deselect All</button></div>
            <span>{selectedAssets.length} selected</span>
            <button className="primary-button" disabled={!selectedAssets.length || !profiles.length} onClick={()=>setBatch({ids:selectedAssets.map(a=>a.id),profileId:String(profiles[0].id),mode:'fit',lowres:'skip',phase:'setup',results:[]})}>Batch Process</button>
          </div>}
          <div className="projects-grid">{currentProject.assets.map(a=><article className="project-card" key={a.id}><label className="batch-select"><input type="checkbox" checked={selectedAssets.some(x=>x.id===a.id)} onChange={e=>selectAssets(e.target.checked ? [...selectedAssets.map(x=>x.id),a.id] : selectedAssets.filter(x=>x.id!==a.id).map(x=>x.id))}/> Select image</label><div className="project-image project-original-preview"><img src={a.url} alt={a.name}/></div><div className="project-info"><h3 style={{overflowWrap:'anywhere'}}>{a.name}</h3><p>Original · {(a.size/1024).toFixed(1)} KB</p><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="primary-button" disabled={isPreparing} onClick={()=>prepareAsset(currentProject,a)}>Prepare Image</button><a className="secondary-button" href={a.url} download={a.name}>Download</a><button className="secondary-button delete-button" onClick={()=>deleteAsset(currentProject,a)}>Delete</button></div><details className="version-disclosure"><summary><Images size={16} aria-hidden="true"/> Processed versions ({a.versions.length}) <ChevronDown size={16} aria-hidden="true"/></summary>{a.versions.map(v=><div key={v.id} style={{borderTop:'1px solid #E2E8F0',padding:'12px 0'}}><img src={v.url} alt={v.name} className="project-version-preview"/><p style={{overflowWrap:'anywhere'}}>{v.name}</p><p>{v.width} × {v.height} px · {(v.size/1024).toFixed(1)} KB · {v.persisted ? "Saved" : "Temporary"}</p><div style={{display:'flex',gap:8}}><a className="secondary-button" href={v.url} download={v.name}>Download</a><button className="secondary-button delete-button" onClick={()=>deleteVersion(currentProject,a,v)}>Delete</button></div></div>)}</details></div></article>)}</div>
          </> : <><div className="section-heading"><h2>All Projects</h2><span>{projects.length} {projects.length === 1 ? "project" : "projects"}</span></div>{projects.length ? <ProjectCards items={projects} onOpen={p=>{setProjectId(p.id);setProjectForm(null);setActivePage("projects");}} onEdit={p=>{setActivePage("projects");setProjectId(p.id);setProjectForm({id:p.id,name:p.name,description:p.description});}} onDelete={deleteProject} onUpload={addProjectImages}/> : <div className="empty-state"><h3>No projects yet</h3><p>Create your first project to get started.</p><button className="primary-button" onClick={newProject}>Create your first project</button></div>}</>}
        </section>}
        {token && profileLoad !== "ready" && <section className="dashboard"><p role="status">{profileLoad === "loading" ? "Loading saved profiles…" : profileError}</p>{profileLoad === "error" && <button className="secondary-button" onClick={() => { setProfileError(""); setProfileLoad("loading"); setProfileRetry(n => n + 1); }}>Retry loading profiles</button>}</section>}
        {activePage === "profiles" && profileLoad === "ready" && (
          <section className="dashboard" aria-busy={profileBusy}>
            {profileError && <p role="alert">{profileError}</p>}
            <fieldset disabled={profileBusy} style={{border:0,padding:0,margin:0,minWidth:0}}>
            {selectedProfileGroup === null && !groupForm && <>
            <div className="welcome-section">
              <div>
                <h1>Image Profiles</h1>
                <p>
                  Create and organize image profiles for different platforms and projects.
                </p>
              </div>

              {selectedProfileGroup === null && <button className="primary-button" onClick={() => setGroupForm({ original: null, name: "", description: "" })}>+ New Group</button>}
            </div>

            <div className="section-heading">
              <div>
                <h2>Profile Groups</h2>
                <p className="section-description">Manage image dimensions, formats and quality settings.</p>
              </div>
              <span>{groups.length} groups · {profiles.length} profiles</span>
            </div>

            </>}
            {selectedProfileGroup === null ? (
              <>
                {groupForm && <form className="profile-form centered-form" onSubmit={saveGroup}>
                  <h3>{groupForm.original === null ? "New Group" : "Edit Group"}</h3>
                  <div className="form-group"><label htmlFor="group-name">Group Name</label><input id="group-name" required maxLength={80} value={groupForm.name} onChange={e => setGroupForm(prev => ({ ...prev, name: e.target.value }))} /></div>
                  <div className="form-group"><label htmlFor="group-description">Description</label><textarea id="group-description" value={groupForm.description} onChange={e => setGroupForm(prev => ({ ...prev, description: e.target.value }))} /></div>
                  <div className="profile-card-actions"><button type="submit" className="primary-button">Save Group</button><button type="button" className="secondary-button" onClick={() => setGroupForm(null)}>Cancel</button></div>
                </form>}
                <div className="profile-groups" hidden={Boolean(groupForm)}>
                  {groups.map(group => <div className="profile-group" key={group.name}>
                    <div className="profile-group-icon"><SlidersHorizontal size={24} /></div>
                    <div style={{ minWidth: 0, overflowWrap: "anywhere" }}>
                      <h3>{group.name}</h3><p>{group.description}</p>
                      <span>{profiles.filter(p => p.group === group.name).length} profiles</span>
                      <div className="profile-card-actions" style={{ flexWrap: "wrap", marginTop: 12 }}>
                        <button className="primary-button" onClick={() => { setGroupForm(null); handleCancelProfileForm(); setSelectedProfileGroup(group.name); }}>View Profiles</button>
                        <button className="secondary-button" onClick={() => setGroupForm({ original: group.name, name: group.name, description: group.description })}>Edit</button>
                        <button className="secondary-button delete-button" onClick={() => deleteGroup(group.name)}>Delete</button>
                      </div>
                    </div>
                  </div>)}
                </div>
              </>
            ) : (
              <div className="profile-group-view">
                {isCreatingProfile ? (
                  <div>
                    <button className="project-back-button back-project" onClick={handleCancelProfileForm}><ArrowLeft size={17} aria-hidden="true"/> Back to Profiles</button>
                    <div className="centered-form profile-editor">
                      <div>
                        <h1>
                          {editingProfileId !== null
                            ? "Edit Image Profile"
                            : "New Image Profile"}
                        </h1>
                        <p>{editingProfileId !== null ? "Edit an existing profile for" : "Create a new profile for"} {selectedProfileGroup}.</p>
                        <div className="profile-form">
                          <div className="form-group">
                            <label htmlFor="profile-name">Profile Name</label>
                            <input
                              id="profile-name"
                              type="text"
                              name="name"
                              value={profileForm.name}
                              onChange={handleProfileChange}
                              placeholder="e.g. Biology Chapter Images"
                            />
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-description">
                              Description
                            </label>
                            <textarea
                              id="profile-description"
                              name="description"
                              value={profileForm.description}
                              onChange={handleProfileChange}
                              placeholder="Describe what this profile is used for..."
                              rows="3"
                            />
                          </div>

                          <div className="dimensions-row">
                            <div className="form-group">
                              <label htmlFor="profile-width">Width (px)</label>
                              <input
                                id="profile-width"
                                type="number"
                                name="width"
                                min="1"
                                value={profileForm.width}
                                onChange={handleProfileChange}
                                placeholder="e.g. 1200"
                              />
                            </div>

                            <div className="form-group">
                              <label htmlFor="profile-height">
                                Height (px)
                              </label>
                              <input
                                id="profile-height"
                                type="number"
                                name="height"
                                min="1"
                                value={profileForm.height === "Auto" ? "" : profileForm.height}
                                disabled={profileForm.height === "Auto"}
                                onChange={handleProfileChange}
                                placeholder={profileForm.height === "Auto" ? "Auto" : "e.g. 800"}
                              />
                              <label style={{display:"flex",alignItems:"center",gap:8}}><input style={{width:"auto"}} type="checkbox" checked={profileForm.height === "Auto"} onChange={e=>setProfileForm(prev=>({...prev,height:e.target.checked ? "Auto" : ""}))}/> Automatic height</label>
                            </div>
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-format">Image Format</label>
                            <select
                              id="profile-format"
                              name="format"
                              value={profileForm.format}
                              onChange={handleProfileChange}
                            >
                              <option value="JPG">JPG</option>
                              <option value="PNG">PNG</option>
                              <option value="WebP">WebP</option>
                            </select>
                          </div>

                          <div className="form-group">
                            <label htmlFor="profile-quality">
                              Image Quality: {profileForm.quality}%
                            </label>
                            <input
                              id="profile-quality"
                              type="range"
                              name="quality"
                              min="1"
                              max="100"
                              value={profileForm.quality}
                              onChange={handleProfileChange}
                            />
                          </div>
                          <div className="form-actions">
                            <button
                              className="primary-button"
                              type="button"
                              onClick={handleCreateProfile}
                            >
                              {editingProfileId !== null
                                ? "Save Changes"
                                : "Create Profile"}
                            </button>

                            <button
                              className="secondary-button"
                              type="button"
                              onClick={handleCancelProfileForm}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="welcome-section">
                      <div>
                        <h1>{selectedProfileGroup}</h1>
                        <p>
                          Create, manage and organize image preparation
                          profiles.
                        </p>
                      </div>

                      <button
                        className="primary-button"
                        onClick={() => setIsCreatingProfile(true)}
                      >
                        + New Profile
                      </button>
                    </div>

                    <button
                      className="project-back-button back-project"
                      onClick={() => setSelectedProfileGroup(null)}
                    >
                      <ArrowLeft size={17} aria-hidden="true"/> Back to Profile Groups
                    </button>

                    <div className="section-heading">
                      <div>
                        <h2>Available Profiles</h2>
                        <p className="section-description">
                          Your saved image specifications will appear here.
                        </p>
                      </div>
                      <span>
                        {
                          profiles.filter(
                            (profile) => profile.group === selectedProfileGroup,
                          ).length
                        }{" "}
                        profiles
                      </span>
                    </div>

                    {profiles.filter(
                      (profile) => profile.group === selectedProfileGroup,
                    ).length === 0 ? (
                      <div className="empty-state">
                        <h3>No profiles yet</h3>
                        <p>Create your first image profile to get started.</p>
                      </div>
                    ) : (
                      <div className="profile-list">
                        {profiles
                          .filter(
                            (profile) => profile.group === selectedProfileGroup,
                          )
                          .map((profile) => (
                            <div className="profile-card" key={profile.id}>
                              <h3>{profile.name}</h3>
                              <p>{profile.description}</p>
                              <p>
                                {profile.width} × {heightLabel(profile)} px
                              </p>
                              <p>
                                {profile.format} · Quality: {profile.quality}%
                              </p>

                              <div className="profile-card-actions">
                                <button
                                  className="secondary-button"
                                  type="button"
                                  onClick={() => handleEditProfile(profile)}
                                >
                                  Edit
                                </button>

                                <button className="secondary-button" type="button" onClick={() => duplicateProfile(profile)}>Duplicate</button>
                                <button
                                  className="secondary-button delete-button"
                                  type="button"
                                  onClick={() =>
                                    handleDeleteProfile(profile.id)
                                  }
                                >
                                  Delete
                                </button>
                              </div>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
            </fieldset>
          </section>
        )}

        {activePage === "image-preparation" && (
          <section className="dashboard" inert={projectBusy || batch ? true : undefined} aria-busy={projectBusy}>
            {sourceAsset && <button className="secondary-button back-project" disabled={isPreparing} onClick={backToProject}>← Back to Project</button>}
            <div className="welcome-section">
              <div>
                <h1>Image Preparation</h1>
                <p>
                  Upload, resize and optimize images using your saved profiles.
                </p>
              </div>
            </div>

            <div className="section-heading">
              <div>
                <h2>Prepare Your Image</h2>
                <p className="section-description">
                  Select an image and choose your preparation profile.
                </p>
              </div>
            </div>

            <div className="preparation-layout">
              <div className="preparation-main">
                <div className="preparation-panel">
                  <h3>Upload Image</h3>
                  <p>Choose an image from your computer to get started.</p>

                  <div className={`upload-area${selectedImage ? " upload-compact" : ""}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); handleImageSelect({ target: { files: event.dataTransfer.files, value: "" } }); }}>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageSelect}
                      hidden
                    />

                    <Image size={38} strokeWidth={1.5} />

                    <h3>Drop your image here</h3>
                    <p>or click to browse files</p>

                    <button
                      className="secondary-button"
                      type="button"
                      disabled={isPreparing} onClick={() => fileInputRef.current?.click()}
                    >
                      Choose Image
                    </button>

                    <span>JPG, PNG or WebP · Maximum 20 MB</span>
                  </div>
                </div>

                <div className="preparation-panel">
                  <h3>Image Preview</h3>
                  <div className="image-preview-section">
                    {selectedImage ? (
                      <>
                        {isAuto(selectedProfile) && <p>Proportional resize — original aspect ratio preserved.</p>}
                        {selectedProfile && !isAuto(selectedProfile) && (
                          <div className="crop-controls">
                            <div className="crop-mode-buttons">
                              <button
                                type="button"
                                className={cropMode === "crop" ? "active" : ""}
                                disabled={isPreparing} onClick={() => { clearPreparedImage(); setCropMode("crop"); }}
                              >
                                Crop
                              </button>

                              <button
                                type="button"
                                className={cropMode === "fit" ? "active" : ""}
                                disabled={isPreparing} onClick={() => { clearPreparedImage(); setCropMode("fit"); }}
                              >
                                Fit
                              </button>
                            </div>

                            <button
                              type="button"
                              className="secondary-button"
                              disabled={isPreparing}
                              onClick={() => {
                                clearPreparedImage();
                                setCrop({ x: 0, y: 0 });
                                setZoom(1);
                              }}
                            >
                              Reset
                            </button>
                          </div>
                        )}

                        <div className="cropper-container" style={{pointerEvents: isPreparing ? "none" : undefined}}>
                          {selectedProfile && !isAuto(selectedProfile) && cropMode === "crop" ? (
                            <Cropper
                              image={selectedImage.url}
                              crop={crop}
                              zoom={zoom}
                              aspect={
                                selectedProfile.width / selectedProfile.height
                              }
                              onCropChange={setCrop}
                              onZoomChange={setZoom}
                              onInteractionStart={() => { if (preparedImage) clearPreparedImage(); }}
                              onCropComplete={(_, croppedAreaPixels) =>
                                setCroppedAreaPixels(croppedAreaPixels)
                              }
                            />
                          ) : (
                            <img
                              src={selectedImage.url}
                              alt={`Preview of ${selectedImage.name}`}
                              className="fit-preview"
                            />
                          )}
                        </div>

                        {selectedProfile && !isAuto(selectedProfile) && cropMode === "crop" && (
                          <div className="zoom-control">
                            <label htmlFor="image-zoom">
                              Zoom: {zoom.toFixed(1)}×
                            </label>

                            <input
                              id="image-zoom"
                              type="range"
                              min="1"
                              max="4"
                              step="0.1"
                              value={zoom}
                              disabled={isPreparing}
                              onChange={(event) => { clearPreparedImage(); setZoom(Number(event.target.value)); }}
                            />
                          </div>
                        )}
                      </>
                    ) : selectedImage ? (
                      <div className="preview-placeholder">
                        <Image size={42} strokeWidth={1.4} />
                        <p>Select an image profile to preview cropping.</p>
                      </div>
                    ) : (
                      <div className="preview-placeholder">
                        <Image size={42} strokeWidth={1.4} />
                        <p>Your image preview will appear here.</p>
                      </div>
                    )}
                  </div>

                  {selectedImage && (
                    <div className="image-file-info">
                      <div>
                        <strong>{selectedImage.name}</strong>
                        <span>{selectedImage.type}</span>
                      </div>
                      <span>
                        {(selectedImage.size / (1024 * 1024)).toFixed(2)} MB
                      </span>
                      <button
                        type="button"
                        className="remove-image-button"
                        disabled={isPreparing} onClick={handleRemoveImage}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="preparation-sidebar">
                <div className="preparation-panel">
                  <h3>Profile Selection</h3>
                  <p>Choose a profile or prepare every profile in a group.</p>
                  <label className="preparation-scope-label" htmlFor="preparation-scope">Preparation scope</label>
                  <select id="preparation-scope" className="preparation-select" value={preparationScope} disabled={isPreparing} onChange={e=>{clearPreparedImage();setCroppedAreaPixels(null);setCrop({x:0,y:0});setZoom(1);setPreparationScope(e.target.value);}}>
                    <option value="single">Single Profile</option><option value="group">Entire Profile Group</option>
                  </select>
                  {preparationScope === "single" && <div style={{marginTop:12}}>

                  <select
                    className="preparation-select"
                    value={selectedProfileId}
                    disabled={isPreparing}
                    onChange={(event) => { clearPreparedImage(); setCroppedAreaPixels(null); setCrop({x:0,y:0}); setZoom(1); setSelectedProfileId(event.target.value); }}
                  >
                    <option value="" disabled>
                      Select an image profile
                    </option>
                    {profiles.map((profile) => (
                      <option key={profile.id} value={profile.id}>
                        {profile.group} – {profile.name}
                      </option>
                    ))}
                  </select></div>}
                </div>

                {preparationScope === "single" && <div className="preparation-panel">
                  <h3>Preparation Settings</h3>
                  <p>Selected profile specifications.</p>

                  <div className="settings-placeholder">
                    <span>Width</span>
                    <strong>
                      {selectedProfile ? `${selectedProfile.width} px` : "—"}
                    </strong>
                  </div>

                  <div className="settings-placeholder">
                    <span>Height</span>
                    <strong>
                      {selectedProfile ? isAuto(selectedProfile) ? "Auto (proportional)" : `${selectedProfile.height} px` : "—"}
                    </strong>
                  </div>

                  <div className="settings-placeholder">
                    <span>Format</span>
                    <strong>
                      {selectedProfile ? selectedProfile.format : "—"}
                    </strong>
                  </div>

                  <div className="settings-placeholder">
                    <span>Quality</span>
                    <strong>
                      {selectedProfile ? (selectedProfile.format === "PNG" ? "Lossless" : `${selectedProfile.quality}%`) : "—"}
                    </strong>
                  </div>
                </div>}

                <button
                  className="primary-button"
                  onClick={preparationScope === "single" ? handlePrepareImage : ()=>{setProjectError('');setZipError('');setBatch({groupMode:true,groupName:groups.find(g=>profiles.some(p=>p.group===g.name))?.name || '',source:{...selectedImage,id:sourceAsset?.assetId || 'local'},projectId:sourceAsset?.projectId,mode:'fit',lowres:'skip',phase:'setup',results:[]});}}
                  disabled={!selectedImage || (preparationScope === "single" ? !selectedProfile : !profiles.length) || isPreparing}
                >
                  {isPreparing ? "Preparing..." : preparationScope === "group" ? "Prepare Profile Group" : "Prepare Image"}
                </button>
                {preparationError && (
                  <p className="preparation-error">{preparationError}</p>
                )}

                {preparedImage && (
                  <div className="prepared-result preparation-panel">
                    <h3>Prepared Image</h3>

                    <img
                      src={preparedImage.url}
                      alt={`Prepared image: ${preparedImage.name}`}
                      className="prepared-result-preview"
                    />

                    <div className="prepared-result-info">
                      <p>
                        <strong>File:</strong> {preparedImage.name}
                      </p>
                      <p>
                        <strong>Dimensions:</strong> {preparedImage.width} ×{" "}
                        {preparedImage.height} px
                      </p>
                      <p>
                        <strong>Size:</strong>{" "}
                        {(preparedImage.size / 1024).toFixed(1)} KB
                      </p>
                      <p>
                        <strong>Format:</strong> {preparedImage.type}
                      </p>
                    </div>

                    {sourceAsset && <button className="primary-button" style={{marginBottom:8}} onClick={saveVersion}>Save to Project</button>}
                    <a
                      href={preparedImage.url}
                      download={preparedImage.name}
                      onClick={() => setPreparedImage(prev => prev ? {...prev, downloadRequested:true} : prev)}
                      className="primary-button"
                    >
                      Download Image
                    </a>
                  </div>
                )}
              </div>
            </div>
          </section>
        )}
              {batch && <div className="batch-overlay"><section className="batch-dialog preparation-panel" role="dialog" aria-modal="true" aria-labelledby="batch-title">
          <h3 className="batch-title" id="batch-title">{batch.groupMode ? "Entire Profile Group" : "Batch Image Preparation"}</h3>
          {batchEdit && editAsset && editProfile ? <div className="batch-editor">
            <h4>{editAsset.name}</h4><p>{editProfile.name} · {editProfile.width} × {editProfile.height} px</p>
            <div className="crop-mode-buttons">{['crop','fit'].map(mode => <button key={mode} disabled={editBusy} className={batchEdit.mode===mode?'active':''} onClick={()=>{editArea.current=null;setBatchEdit(prev=>({...prev,mode,crop:{x:0,y:0},zoom:1}));}}>{mode==='crop'?'Crop':'Fit'}</button>)}</div>
            <div className="cropper-container">{batchEdit.mode==='crop' ? <Cropper image={editAsset.url} crop={batchEdit.crop} zoom={batchEdit.zoom} aspect={editProfile.width/editProfile.height} onCropChange={crop=>setBatchEdit(prev=>prev?{...prev,crop}:prev)} onZoomChange={zoom=>setBatchEdit(prev=>prev?{...prev,zoom}:prev)} onCropComplete={(_,area)=>{editArea.current=area;}}/> : <img className="fit-preview" src={editAsset.url} alt={editAsset.name}/>}</div>
            {batchEdit.mode==='crop' && <div className="zoom-control"><label htmlFor="batch-zoom">Zoom</label><input id="batch-zoom" type="range" min="1" max="3" step="0.01" disabled={editBusy} value={batchEdit.zoom} onChange={e=>setBatchEdit(prev=>({...prev,zoom:Number(e.target.value)}))}/></div>}
            {editError && <p role="alert">{editError}</p>}
            <div className="form-actions"><button className="primary-button" disabled={editBusy} onClick={applyBatchEdit}>{editBusy?'Preparing…':'Apply Adjustment'}</button><button className="secondary-button" disabled={editBusy} onClick={async ()=>{if((await ask("Discard unapplied adjustments?", "Discard adjustments", "Discard", "warning"))) setBatchEdit(null);}}>← Back to Batch Review</button></div>
          </div> : batch.phase === 'setup' ? <div className="profile-form">
            <p>{batch.groupMode ? batch.source.name : `${batch.ids.length} images selected`}</p>
            {batch.groupMode ? <div className="form-group"><label htmlFor="batch-group">Profile Group</label><select id="batch-group" value={batch.groupName} onChange={e=>setBatch({...batch,groupName:e.target.value})}>{groups.map(g=><option key={g.name} value={g.name}>{g.name} ({profiles.filter(p=>p.group===g.name).length})</option>)}</select><p>{groupProfiles.length ? groupProfiles.map(p=>`${p.name} — ${p.width} × ${heightLabel(p)} · ${p.format}`).join(' • ') : 'This group has no profiles yet.'}</p></div> : <div className="form-group"><label htmlFor="batch-profile">Image Profile</label><select id="batch-profile" value={batch.profileId} onChange={e=>setBatch({...batch,profileId:e.target.value})}>{profiles.map(p=><option key={p.id} value={p.id}>{p.group} / {p.name} — {p.width} × {heightLabel(p)}</option>)}</select></div>}
            <div className="form-group"><label htmlFor="batch-mode">Processing Mode</label><p>Automatic-height profiles always preserve the original proportions, regardless of this setting.</p><select id="batch-mode" value={batch.mode} onChange={e=>setBatch({...batch,mode:e.target.value})}><option value="fit">Fit — preserve entire image</option><option value="crop">Crop — automatic center crop</option></select></div>
            <div className="form-group"><label htmlFor="batch-lowres">Low-resolution images</label><select id="batch-lowres" value={batch.lowres} onChange={e=>setBatch({...batch,lowres:e.target.value})}><option value="skip">Skip and report</option><option value="allow">Allow upscaling</option></select></div>
            <div className="form-actions"><button className="primary-button" disabled={batch.groupMode && !groupProfiles.length} onClick={runBatch}>{batch.groupMode ? "Process Profile Group" : "Process Selected Images"}</button><button className="secondary-button" onClick={closeBatch}>Cancel</button></div>
          </div> : <>
            <div className="batch-progress"><p role="status">{batch.phase==='running'?'Processing…':batch.stopped?'Processing stopped':'Processing complete'} — {batch.results.length} / {batch.total}</p>
            <progress max={batch.total || 1} value={batch.results.length}/>
            <p>{batch.results.filter(r=>r.status==='Processed').length} processed · {batch.results.filter(r=>r.status==='Skipped').length} skipped · {batch.results.filter(r=>r.status==='Failed').length} failed</p></div>
            {batchBusy ? <button className="secondary-button" onClick={()=>{batchStop.current=true;}}>Stop after current image</button> : <><div className="batch-review-body"><p>{batch.saved ? "Results saved to project." : canSaveBatch ? "Unsaved results remain temporary. Saved results are stored in your project." : "Download your results as ZIP. To save to a project, start from an original image in My Projects."}</p><div className="batch-results">{batch.results.map(r=><article className="profile-card" key={r.resultId}>{r.url && <img src={r.url} alt={r.name}/>}<h3 title={batch.groupMode ? r.profileName : r.name}>{batch.groupMode ? r.profileName : r.name}</h3>{batch.groupMode && <p className="batch-filename" title={r.name}>{r.name}</p>}<p className={r.status === "Processed" ? "processed-status" : ""}>{r.status}{r.reason ? ` — ${r.reason}` : ''}{r.adjusted ? ' · Adjusted' : ''}{r.savedId ? ' · Saved' : ''}</p><button className="secondary-button" disabled={r.autoHeight || batch.saved || r.savedId || zipBusy || projectBusy} onClick={()=>openBatchEdit(r)}>{r.autoHeight ? "Proportional resize" : "Adjust Image"}</button></article>)}</div>{projectError && <p role="alert">{projectError}</p>}{zipError && <p role="alert">{zipError}</p>}</div><div className="form-actions batch-final-actions"><button className="primary-button" disabled={!canSaveBatch || batch.saved || projectBusy || zipBusy || !batch.results.some(r=>r.blob && !r.savedId)} onClick={saveBatch}>{projectBusy ? 'Saving…' : batch.saved ? 'Saved to Project' : 'Save All to Project'}</button><button className="secondary-button" disabled={projectBusy || zipBusy || !batch.results.some(r=>r.blob)} onClick={downloadBatch}>{zipBusy ? 'Creating ZIP…' : 'Download All as ZIP'}</button><button className="project-back-button" disabled={projectBusy || zipBusy} onClick={()=>closeBatch()}><ArrowLeft size={17} aria-hidden="true"/>{batch.groupMode ? "Back to Image Preparation" : "Back to Project"}</button>{batch.groupMode && canSaveBatch && <button className="project-back-button" disabled={projectBusy || zipBusy} onClick={()=>closeBatch(true)}><ArrowLeft size={17} aria-hidden="true"/> Back to Project</button>}</div></>}
          </>}
        </section></div>}
</main>
    </div>
  );
}

export default App;
