// Survey coordinates below were measured at 1/30; converted once below to
// runtime metres. Logical anchors never refer to GLB mesh names.
export const APARTMENT = {
    scale: 1 / 37, offset: [0, 1.296 / 37, 0], propScale: 30 / 37,
    phoneYaw: Math.PI,
    // Workstation poses and screen are already in runtime metres.
    spawn: [-.85, 1.65, 2.05], seated: [-.47, .68, 1.54],
    phone: [-1.85, 1.16, 10.52],
    // Surveyed from the existing laptop display, offset 1 mm to avoid z-fighting.
    screen: {
        position: [-.227525008, .307854620, 1.119414352], width: .382174551, height: .226364062,
        normal: [-.589308624, .366501268, .719994560],
        up: [.232134751, .930417552, -.283613534],
    },
    anchors: {
        record: { label: '阅读新闻', position: [-.65, 1.15, 10.38], size: [.37, .025, .48] },
        bill: { label: '阅读逾期账单', position: [-1.35, 1.15, 10.87], size: [.28, .025, .4] },
        sink: { label: '洗手', position: [-8.5, 1.04, 11.65], size: [.65, .23, .85] },
        toilet: { label: '使用马桶', position: [-8.33, .28, 13.25], size: [.6, .55, .85] },
        rentalExit: { label: '打开住宅大门', position: [-3.55, 1.3, 13.96], size: [1.4, 2.55, .16] },
    },
    doors: [
        { id: 'bedroomDoor', x: -9.25, z: 7.29, axis: 'x', width: 1.02, swing: Math.PI / 2 },
        { id: 'bathDoor', x: -9.25, z: 10.06, axis: 'x', width: .88, swing: -Math.PI / 2 },
        { id: 'hallDoor', x: -5.57, z: 7.29, axis: 'x', width: 1.02, swing: Math.PI / 2, initialOpen: true },
        { id: 'showerDoor', x: -7.914, z: 12.333, width: 1.049, swing: -Math.PI / 2, glass: true },
    ],
    // Baked, material-merged door leaves: isolate triangles only inside these
    // surveyed volumes in a runtime copy. Source GLB and other furniture are intact.
    doorCutouts: [
        { min: [-9.42, -.01, 7.26], max: [-9.03, 2.71, 8.34] },
        { min: [-9.42, -.01, 10.03], max: [-9.03, 2.71, 10.98] },
        { min: [-5.74, -.01, 7.26], max: [-5.35, 2.71, 8.34] },
        { min: [-7.94, -.01, 12.29], max: [-6.83, 2.59, 12.38] },
    ],
    rooms: [
        { id: 'bedroom', x: -11.2, z: 4.7, w: 4.1, d: 5.3 },
        { id: 'bathroom', x: -7.4, z: 12, w: 2, d: 3.7 },
        { id: 'living', x: -3, z: 7, w: 5.9, d: 13.8 },
    ],
};

// Calibrate furniture as well as walls: the original dining surface is now
// 0.93 m and the interior wall height 2.41 m; the player remains 1.65 m tall.
const factor = APARTMENT.propScale;
APARTMENT.phone = APARTMENT.phone.map(v => v * factor);
for (const a of Object.values(APARTMENT.anchors)) { a.position = a.position.map(v => v * factor); a.size = a.size.map(v => v * factor); }
for (const d of APARTMENT.doors) { d.x *= factor; d.z *= factor; d.width *= factor; d.height = 2.65 * factor; }
for (const v of APARTMENT.doorCutouts) { v.min = v.min.map(n => n * factor); v.max = v.max.map(n => n * factor); }
for (const r of APARTMENT.rooms) for (const key of ['x', 'z', 'w', 'd']) r[key] *= factor;

