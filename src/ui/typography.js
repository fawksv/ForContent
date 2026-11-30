// System fonts only; shared by DOM and canvas surfaces without network requests.
export const UI_FONT='"Segoe UI", "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
export const PAPER_FONT='"Songti SC", "SimSun", "Times New Roman", serif';
export function applyTypography(){
 document.documentElement.style.setProperty('--font-ui',UI_FONT);
 document.documentElement.style.setProperty('--font-paper',PAPER_FONT);
}
