// Runs before first paint, as the first child of <StageRoot>: copies the
// stage from the URL (?stage=…) or localStorage onto the root's data-stage
// attribute, so the CSS reorder applies immediately and the page does not
// shift when React hydrates. Mirrors readInitial() in Stage.tsx.
const SCRIPT = `(function(){try{var r=document.currentScript.parentElement,s=new URLSearchParams(location.search).get("stage");if(s!=="researching"&&s!=="hosting"){try{s=localStorage.getItem("sos-resources-stage")}catch(e){s=null}}if(s==="researching"||s==="hosting")r.setAttribute("data-stage",s)}catch(e){}})();`;

export function StageBootScript() {
  return <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />;
}
