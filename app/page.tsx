"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, ChefHat, Clock3, Heart, ImagePlus, Link2, Minus, Pencil, Plus, Search, SlidersHorizontal, Sparkles, Trash2, Users, X } from "lucide-react";
import { toast } from "sonner";
import { parseRecipeIngredient } from "@/lib/recipe-ingredient";
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/sonner";

type Ingredient = { amount: string; unit: string; name: string };
type Recipe = { id: string; name: string; description: string; category: string; prepTime: number; servings: number; image: string; ingredients: Ingredient[]; steps: string[]; notes: string; source: string; favorite: boolean };
const categories = ["Mind", "Levesek", "Főételek", "Húsételek", "Köretek", "Tészták", "Saláták", "Desszertek", "Sütemények", "Reggelik", "Egyéb"];
const blankRecipe = (): Recipe => ({ id:"", name:"", description:"", category:"Főételek", prepTime:30, servings:4, image:"", ingredients:[{amount:"",unit:"",name:""}], steps:[""], notes:"", source:"", favorite:false });
const fmt = (value: string, ratio: number) => { const n = Number(value.replace(",",".")); if (!Number.isFinite(n) || !value.trim()) return value; return String(Math.round(n * ratio * 100) / 100).replace(".",","); };
const MAX_UPLOAD_IMAGE_SIZE = 800_000;
const RETRY_UPLOAD_IMAGE_SIZE = 350_000;
const MAX_SOURCE_IMAGE_SIZE = 25_000_000;

async function prepareImageForUpload(file:File,maxSize=MAX_UPLOAD_IMAGE_SIZE,forceCompression=false):Promise<File>{
  if(file.size>MAX_SOURCE_IMAGE_SIZE)throw new Error("A kép legfeljebb 25 MB lehet.");
  if(file.size<=maxSize&&!forceCompression)return file;
  if(typeof createImageBitmap!=="function")throw new Error("Ezt a képet nem sikerült feltöltés előtt kisebbre alakítani.");
  const bitmap=await createImageBitmap(file);
  try{
    const longestSide=Math.max(bitmap.width,bitmap.height);
    let scale=Math.min(1,2048/longestSide);
    let quality=0.86;
    for(let attempt=0;attempt<6;attempt++){
      const canvas=document.createElement("canvas");
      canvas.width=Math.max(1,Math.round(bitmap.width*scale));
      canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      const context=canvas.getContext("2d");
      if(!context)throw new Error("A képet nem sikerült előkészíteni.");
      context.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(result=>result?resolve(result):reject(new Error("A képet nem sikerült tömöríteni.")),"image/webp",quality));
      if(blob.size<=maxSize){
        const extension=blob.type==="image/webp"?"webp":blob.type==="image/jpeg"?"jpg":"png";
        const name=file.name.replace(/\.[^.]+$/,"")||"recept-kep";
        return new File([blob],`${name}.${extension}`,{type:blob.type});
      }
      scale*=0.82;
      quality=Math.max(0.58,quality-0.06);
    }
    throw new Error("A képet nem sikerült elég kicsire alakítani. Próbálj kisebb képet.");
  }finally{bitmap.close();}
}

async function uploadRecipeImage(file:File):Promise<string>{
  const send=async(uploadFile:File)=>{const fd=new FormData();fd.append("image",uploadFile);return fetch("/api/images",{method:"POST",body:fd});};
  let response=await send(await prepareImageForUpload(file));
  if(response.status===413)response=await send(await prepareImageForUpload(file,RETRY_UPLOAD_IMAGE_SIZE,true));
  const responseText=await response.text();
  let data:{url?:unknown;error?:unknown}|null=null;
  try{data=JSON.parse(responseText)}catch{}
  if(response.status===413)throw new Error("A kép a tömörítés után is túllépi a feltöltési korlátot. Próbálj kisebb képet.");
  if(!response.ok)throw new Error(typeof data?.error==="string"?data.error:"A kép feltöltése nem sikerült. Próbáld meg újra.");
  if(typeof data?.url!=="string")throw new Error("A kép feltöltési válasza érvénytelen.");
  return data.url;
}

export default function Home() {
  const [recipes, setRecipes] = useState<Recipe[]>([]); const [query,setQuery]=useState(""); const [category,setCategory]=useState("Mind"); const [favoritesOnly,setFavoritesOnly]=useState(false); const [selected,setSelected]=useState<Recipe|null>(null); const [servings,setServings]=useState(4); const [editorOpen,setEditorOpen]=useState(false); const [editorTab,setEditorTab]=useState("manual"); const [draft,setDraft]=useState<Recipe>(blankRecipe()); const [preview,setPreview]=useState(false); const [importUrl,setImportUrl]=useState(""); const [importing,setImporting]=useState(false); const [saving,setSaving]=useState(false); const [imageFile,setImageFile]=useState<File|null>(null);
  const [loading,setLoading]=useState(true);
  const [loadError,setLoadError]=useState(false);
  const [deleteTarget,setDeleteTarget]=useState<Recipe|null>(null);
  const [deleting,setDeleting]=useState(false);
  useEffect(()=>{let active=true;fetch("/api/recipes").then(r=>{if(!r.ok)throw new Error("A recepttár nem érhető el.");return r.json();}).then(data=>{if(!Array.isArray(data.recipes))throw new Error("Érvénytelen receptlista.");if(active)setRecipes(data.recipes);}).catch(()=>{if(active)setLoadError(true);}).finally(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  useEffect(()=>{
    if(!editorOpen)return;
    const handlePaste=(event:ClipboardEvent)=>{
      const item=Array.from(event.clipboardData?.items??[]).find(value=>value.kind==="file"&&value.type.startsWith("image/"));
      const file=item?.getAsFile();
      if(!file)return;
      event.preventDefault();
      if(file.size>MAX_SOURCE_IMAGE_SIZE){toast.error("A kép legfeljebb 25 MB lehet.");return;}
      const extension=file.type.split("/")[1]?.split("+")[0]||"png";
      setImageFile(new File([file],`recept-kep-${Date.now()}.${extension}`,{type:file.type}));
      toast.success("A kép beillesztve. Mentéskor feltöltöm.");
    };
    window.addEventListener("paste",handlePaste);
    return()=>window.removeEventListener("paste",handlePaste);
  },[editorOpen]);
  const filtered = useMemo(()=>recipes.filter(r=>(!favoritesOnly||r.favorite)&&(category==="Mind"||r.category===category)&&(`${r.name} ${r.description} ${r.ingredients.map(i=>i.name).join(" ")}`.toLowerCase().includes(query.toLowerCase()))),[recipes,query,category,favoritesOnly]);
  const openRecipe=(recipe:Recipe)=>{setSelected(recipe);setServings(recipe.servings)};
  const toggleFavorite=async(recipe:Recipe,e?:React.MouseEvent)=>{e?.stopPropagation();const favorite=!recipe.favorite;setRecipes(rs=>rs.map(r=>r.id===recipe.id?{...r,favorite}:r));if(selected?.id===recipe.id)setSelected({...recipe,favorite});await fetch(`/api/recipes/${recipe.id}`,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({favorite})}).catch(()=>{});};
  const startNew=()=>{setDraft(blankRecipe());setImageFile(null);setPreview(false);setEditorTab("manual");setEditorOpen(true)};
  const startEdit=(recipe:Recipe)=>{setDraft({...recipe,ingredients:recipe.ingredients.map(i=>i.amount.trim()||i.unit.trim()?{...i}:parseRecipeIngredient(i.name)),steps:[...recipe.steps]});setImageFile(null);setPreview(false);setEditorTab("manual");setSelected(null);setEditorOpen(true)};
  const askDelete=(recipe:Recipe)=>{setSelected(null);setDeleteTarget(recipe)};
  const cancelDelete=()=>{if(deleting||!deleteTarget)return;setSelected(deleteTarget);setDeleteTarget(null)};
  const confirmDelete=async()=>{
    if(!deleteTarget)return;
    setDeleting(true);
    try{
      const res=await fetch(`/api/recipes/${encodeURIComponent(deleteTarget.id)}`,{method:"DELETE"});
      if(!res.ok&&res.status!==404)throw new Error("A recept törlése nem sikerült.");
      setRecipes(rs=>rs.filter(r=>r.id!==deleteTarget.id));
      setDeleteTarget(null);
      toast.success("A recept törölve.");
    }catch{toast.error("A recept törlése nem sikerült. Próbáld meg újra.");}
    finally{setDeleting(false)}
  };
  const startImport=()=>{startNew();setEditorTab("import")};
  const patchDraft=(key:keyof Recipe,value:any)=>setDraft(d=>({...d,[key]:value}));
  const changeIngredient=(index:number,key:keyof Ingredient,value:string)=>patchDraft("ingredients",draft.ingredients.map((v,i)=>i===index?{...v,[key]:value}:v));
  const saveDraft=async()=>{
    if(!draft.name.trim()||draft.ingredients.every(i=>!i.name.trim())||draft.steps.every(s=>!s.trim())){toast.error("A név, legalább egy hozzávaló és egy lépés kötelező.");return;}
    setSaving(true);
    try {
      let image=draft.image;
      if(imageFile)image=await uploadRecipeImage(imageFile);
      const updating=Boolean(draft.id);
      const payload={...draft,id:draft.id||crypto.randomUUID(),image,ingredients:draft.ingredients.filter(i=>i.name.trim()),steps:draft.steps.filter(Boolean)};
      const res=await fetch(updating?"/api/recipes/"+draft.id:"/api/recipes",{method:updating?"PUT":"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      if(!res.ok)throw new Error((await res.json()).error);
      setRecipes(r=>updating?r.map(x=>x.id===payload.id?payload:x):[payload,...r]);
      setEditorOpen(false);
      toast.success(updating?"A recept módosításai mentve.":"A recept bekerült a ReceptTárba.");
    }catch(error){toast.error(error instanceof Error?error.message:"Nem sikerült menteni.");}
    finally{setSaving(false)}
  };
  const importRecipe=async()=>{setImporting(true);try{const res=await fetch("/api/import",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url:importUrl})});const data=await res.json();if(!res.ok)throw new Error(data.error);setDraft({...blankRecipe(),...data.recipe,id:""});setPreview(false);setEditorTab("manual");toast.success("A recept adatait beolvastam. Ellenőrizd és javítsd őket mentés előtt!");}catch(error){toast.error(error instanceof Error?error.message:"Az importálás nem sikerült.");}finally{setImporting(false)}};
  return <><Toaster position="bottom-center" richColors/><main>
    <header className="topbar"><a className="brand" href="#"><span><ChefHat/></span><b>ReceptTár</b></a><div className="desktop-actions"><Button variant="outline" className="import-btn" onClick={startImport}><Link2/> Importálás</Button><Button className="primary-btn" onClick={startNew}><Plus/> Új recept</Button></div></header>
    <section className="intro"><div><p className="eyebrow">A TE CSALÁDI SZAKÁCSKÖNYVED</p><h1>Mi kerüljön ma<br/><em>az asztalra?</em></h1><p className="intro-copy">Keresd meg a kedvenc recepted, vagy ments el egy újat a családi gyűjteménybe.</p></div><div className="stat"><strong>{recipes.length}</strong><span>mentett recept</span><BookOpen/></div></section>
    <section className="toolbar"><label className="search"><Search/><Input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Keress név vagy hozzávaló alapján…"/><kbd>⌘ K</kbd></label><Button variant={favoritesOnly?"default":"outline"} className={favoritesOnly?"fav-filter active":"fav-filter"} onClick={()=>setFavoritesOnly(v=>!v)}><Heart fill={favoritesOnly?"currentColor":"none"}/> Kedvenceim</Button></section>
    <nav className="chips" aria-label="Kategóriák">{categories.map(c=><button key={c} className={category===c?"chip active":"chip"} onClick={()=>setCategory(c)}>{c}</button>)}</nav>
    <section className="result-head"><div><h2>{favoritesOnly?"Kedvenc receptek":category==="Mind"?"Minden recept":category}</h2><p>{filtered.length} találat</p></div><SlidersHorizontal/></section>
    {filtered.length?<section className="recipe-grid">{filtered.map(recipe=><article className="recipe-card" key={recipe.id} tabIndex={0} onClick={()=>openRecipe(recipe)} onKeyDown={e=>e.key==="Enter"&&openRecipe(recipe)}><div className="card-image"><img src={recipe.image||"/recipe-placeholder.svg"} alt={recipe.name}/><span className="category-pill">{recipe.category}</span><button className="heart-button" aria-label="Kedvenc" onClick={e=>toggleFavorite(recipe,e)}><Heart fill={recipe.favorite?"currentColor":"none"}/></button></div><div className="card-copy"><h3>{recipe.name}</h3><p>{recipe.description}</p><div className="meta"><span><Clock3/> {recipe.prepTime} perc</span><span><Users/> {recipe.servings} adag</span><span className="open">Megnyitás →</span></div></div></article>)}</section>:<div className="empty"><ChefHat/><h3>{loading?"Betöltés…":loadError?"A recepttár nem érhető el":recipes.length===0?"Még nincs recepted":"Nincs találat"}</h3><p>{loading?"A mentett receptek betöltése.":loadError?"Ellenőrizd a helyi adatbázist, majd frissítsd az oldalt.":recipes.length===0?"Kezdd az első recept felvételével vagy importálásával.":"Próbálj más keresést vagy kategóriát."}</p></div>}
    <button className="mobile-add" onClick={startNew}><Plus/> Új recept</button>
  </main>
  <Dialog open={!!selected} onOpenChange={open=>!open&&setSelected(null)}>{selected&&<DialogContent className="detail-dialog"><div className="detail-hero"><img src={selected.image||"/recipe-placeholder.svg"} alt={selected.name}/><button className="detail-heart" onClick={()=>toggleFavorite(selected)}><Heart fill={selected.favorite?"currentColor":"none"}/></button></div><div className="detail-body"><DialogHeader><span className="detail-cat">{selected.category}</span><DialogTitle className="detail-title">{selected.name}</DialogTitle><DialogDescription className="detail-desc">{selected.description}</DialogDescription></DialogHeader><div className="detail-actions"><Button variant="outline" onClick={()=>startEdit(selected)}><Pencil/> Szerkesztés</Button><Button variant="outline" className="delete-btn" onClick={()=>askDelete(selected)}><Trash2/> Törlés</Button></div><div className="detail-meta"><span><Clock3/> {selected.prepTime} perc</span><div className="servings"><Users/><button onClick={()=>setServings(s=>Math.max(1,s-1))}><Minus/></button><strong>{servings} adag</strong><button onClick={()=>setServings(s=>s+1)}><Plus/></button></div></div><div className="detail-columns"><section><h3>Hozzávalók</h3><ul className="ingredient-list">{selected.ingredients.map((item,i)=><li key={i}><b>{fmt(item.amount,servings/selected.servings)} {item.unit}</b><span>{item.name}</span></li>)}</ul></section><section><h3>Elkészítés</h3><ol className="steps">{selected.steps.map((step,i)=><li key={i}><span>{i+1}</span><p>{step}</p></li>)}</ol></section></div>{selected.notes&&<aside className="notes"><Sparkles/><div><b>Megjegyzés</b><p>{selected.notes}</p></div></aside>}{selected.source&&<p className="source"><b>Forrás:</b> {selected.source.startsWith("http")?<a href={selected.source} target="_blank" rel="noreferrer">Eredeti recept megnyitása ↗</a>:selected.source}</p>}</div></DialogContent>}</Dialog>
  <AlertDialog open={!!deleteTarget} onOpenChange={open=>!open&&cancelDelete()}><AlertDialogContent className="delete-dialog"><AlertDialogHeader><AlertDialogTitle>Biztosan törlöd?</AlertDialogTitle><AlertDialogDescription>„{deleteTarget?.name}” végleg törlődik a gyűjteményedből. Ezt nem lehet visszavonni.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel disabled={deleting}>Mégsem</AlertDialogCancel><Button variant="destructive" disabled={deleting} onClick={confirmDelete}><Trash2/> {deleting?"Törlés…":"Törlés"}</Button></AlertDialogFooter></AlertDialogContent></AlertDialog>
  <Dialog open={editorOpen} onOpenChange={setEditorOpen}><DialogContent className="editor-dialog"><DialogHeader><DialogTitle>{draft.id?"Recept szerkesztése":"Új recept a gyűjteménybe"}</DialogTitle><DialogDescription>{draft.id?"Módosítsd az adatokat, majd mentsd a receptet.":"Vedd fel kézzel, vagy olvasd be egy receptoldalról."}</DialogDescription></DialogHeader><Tabs value={editorTab} onValueChange={setEditorTab}><TabsList className="editor-tabs"><TabsTrigger value="manual">Kézi felvitel</TabsTrigger><TabsTrigger id="import-tab" value="import">Importálás URL-ről</TabsTrigger></TabsList><TabsContent value="import"><div className="import-panel"><label>Receptoldal címe</label><div className="import-row"><Input type="url" placeholder="https://www.nosalty.hu/recept/…" value={importUrl} onChange={e=>setImportUrl(e.target.value)}/><Button disabled={!importUrl||importing} onClick={importRecipe}>{importing?"Beolvasás…":"Beolvasás"}</Button></div><p>Az alkalmazás a weboldal szabványos receptadatait olvassa ki. Az eredményt mentés előtt szabadon szerkesztheted.</p></div></TabsContent><TabsContent value="manual"><RecipeEditor draft={draft} patchDraft={patchDraft} changeIngredient={changeIngredient} imageFile={imageFile} setImageFile={setImageFile}/></TabsContent></Tabs>{draft.name&&<div className="editor-footer"><Button variant="outline" onClick={()=>setPreview(v=>!v)}>{preview?"Vissza a szerkesztéshez":"Ellenőrzés mentés előtt"}</Button><Button className="primary-btn" onClick={saveDraft} disabled={saving}>{saving?"Mentés…":draft.id?"Módosítások mentése":"Recept mentése"}</Button></div>}{preview&&<div className="preview-strip"><b>Mentési előnézet</b><span>{draft.name} · {draft.category} · {draft.servings} adag · {draft.ingredients.length} hozzávaló · {draft.steps.length} lépés</span></div>}</DialogContent></Dialog>
  </>;
}

function RecipeEditor({draft,patchDraft,changeIngredient,imageFile,setImageFile}:{draft:Recipe;patchDraft:(k:keyof Recipe,v:any)=>void;changeIngredient:(i:number,k:keyof Ingredient,v:string)=>void;imageFile:File|null;setImageFile:(f:File|null)=>void}){
  return <div className="editor-form"><div className="form-grid"><label className="wide">Recept neve<Input value={draft.name} onChange={e=>patchDraft("name",e.target.value)} placeholder="Például: Vasárnapi húsleves"/></label><label className="wide">Rövid leírás<Textarea value={draft.description} onChange={e=>patchDraft("description",e.target.value)} placeholder="Mitől különleges ez a recept?"/></label><label>Kategória<Select value={draft.category} onValueChange={v=>patchDraft("category",v)}><SelectTrigger className="select-full"><SelectValue/></SelectTrigger><SelectContent>{categories.slice(1).map(c=><SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent></Select></label><label>Elkészítési idő (perc)<Input type="number" min="1" value={draft.prepTime} onChange={e=>patchDraft("prepTime",Number(e.target.value))}/></label><label>Adagok száma<Input type="number" min="1" value={draft.servings} onChange={e=>patchDraft("servings",Number(e.target.value))}/></label><label className="wide image-field"><span>Recept képe</span><div>{imageFile?<ImageFilePreview file={imageFile}/>:draft.image&&<img className="editor-image-preview" src={draft.image} alt="A recept jelenlegi képe"/>}<ImagePlus/><input type="file" accept="image/*" onChange={e=>setImageFile(e.target.files?.[0]||null)}/><span className="image-hint">{imageFile?.name||"Kép kiválasztása vagy lecserélése"}<small>Másolt kép beillesztése: Ctrl+V · a nagy képeket tömörítjük (max. 25 MB)</small></span></div></label></div><section className="repeat-section"><div className="section-line"><h3>Hozzávalók</h3><Button size="sm" variant="outline" onClick={()=>patchDraft("ingredients",[...draft.ingredients,{amount:"",unit:"",name:""}])}><Plus/> Hozzáadás</Button></div>{draft.ingredients.map((item,i)=><div className="ingredient-row" key={i}><Input placeholder="Mennyiség" value={item.amount} onChange={e=>changeIngredient(i,"amount",e.target.value)}/><Input placeholder="Mértékegység" value={item.unit} onChange={e=>changeIngredient(i,"unit",e.target.value)}/><Input placeholder="Hozzávaló" value={item.name} onChange={e=>changeIngredient(i,"name",e.target.value)}/><button aria-label="Törlés" onClick={()=>patchDraft("ingredients",draft.ingredients.filter((_,x)=>x!==i))}><X/></button></div>)}</section><section className="repeat-section"><div className="section-line"><h3>Elkészítés</h3><Button size="sm" variant="outline" onClick={()=>patchDraft("steps",[...draft.steps,""])}><Plus/> Új lépés</Button></div>{draft.steps.map((step,i)=><div className="step-row" key={i}><span>{i+1}</span><Textarea placeholder="Írd le ezt a lépést…" value={step} onChange={e=>patchDraft("steps",draft.steps.map((s,x)=>x===i?e.target.value:s))}/><button aria-label="Törlés" onClick={()=>patchDraft("steps",draft.steps.filter((_,x)=>x!==i))}><X/></button></div>)}</section><div className="form-grid"><label className="wide">Megjegyzés<Textarea value={draft.notes} onChange={e=>patchDraft("notes",e.target.value)} placeholder="Tálalási tipp, helyettesítés vagy családi emlék…"/></label><label className="wide">Forrás<Input value={draft.source} onChange={e=>patchDraft("source",e.target.value)} placeholder="Saját recept vagy webcím"/></label></div></div>
}

function ImageFilePreview({file}:{file:File}){
  const [src,setSrc]=useState("");
  useEffect(()=>{
    const url=URL.createObjectURL(file);
    setSrc(url);
    return()=>URL.revokeObjectURL(url);
  },[file]);
  return src?<img className="editor-image-preview" src={src} alt="A kiválasztott recept képe"/>:null;
}
