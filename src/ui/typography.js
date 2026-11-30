// System fonts only; shared by DOM and canvas surfaces without network requests.
export const UI_FONT='"Segoe UI", "Helvetica Neue", Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
export const PAPER_FONT='"Songti SC", "SimSun", "Times New Roman", serif';
export const DISPLAY_FONT='Impact, Haettenschweiler, "Arial Narrow", "Microsoft YaHei", sans-serif';
export const STORY_FONT='"Songti SC", "SimSun", Georgia, serif';
export const DEVICE_FONT='"Cascadia Mono", Consolas, "SFMono-Regular", "Liberation Mono", monospace';
export function applyTypography(){
 document.documentElement.style.setProperty('--font-ui',UI_FONT);
 document.documentElement.style.setProperty('--font-paper',PAPER_FONT);
 document.documentElement.style.setProperty('--font-display',DISPLAY_FONT);
 document.documentElement.style.setProperty('--font-story',STORY_FONT);
 document.documentElement.style.setProperty('--font-device',DEVICE_FONT);
}
