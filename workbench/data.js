export const room = { width: 12, depth: 11, height: 3.4, aisle: { x1: -0.65, x2: 0.65, z1: -0.5, z2: 5.5 } };
export const powerPoint = { x: 4.2, z: 4.7 };
export const target = { x1: -.405, x2: .405, y1: .99, y2: 1.84, z: -3.5 };
export const initial = [
  { id: 'screen', type: 'screen', name: '发布会主屏', x: 0, z: -4.9, w: 6, d: 0.38, h: 2.9, fixed: true, power: false },
  { id: 'product', type: 'product', name: '新品 · 弦月休闲椅', x: 0, z: target.z, w: 1.46, d: 1.46, h: target.y2, fixed: true },
  { id: 'lightbox', type: 'lightbox', name: '品牌灯箱', x: -0.48, z: -1.3, w: 1.2, d: 0.34, h: 2.15, rot: 0, power: true },
  { id: 'counter', type: 'counter', name: '发布展台', x: 2.5, z: -2.3, w: 1.5, d: 0.7, h: 0.95, rot: 0 },
  { id: 'seat-0', type: 'green-chair', name: '观众席 A01', x: -2.1, z: 3.1, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 0 },
  { id: 'seat-1', type: 'green-chair', name: '观众席 A02', x: -1.05, z: 3.1, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 0 },
  { id: 'seat-2', type: 'green-chair', name: '观众席 A03', x: 1.05, z: 3.1, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 0 },
  { id: 'seat-3', type: 'green-chair', name: '观众席 A04', x: 2.1, z: 3.1, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 0 },
  { id: 'seat-4', type: 'green-chair', name: '观众席 B01', x: -2.1, z: 1.7, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 1 },
  { id: 'seat-5', type: 'green-chair', name: '观众席 B02', x: -1.05, z: 1.7, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 1 },
  { id: 'seat-6', type: 'green-chair', name: '观众席 B03', x: 1.05, z: 1.7, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 1 },
  { id: 'seat-7', type: 'green-chair', name: '观众席 B04', x: 2.1, z: 1.7, w: 0.72, d: 0.75, h: 1.14, rot: 0, row: 1 },
];
export const homeInitial = [
  { id: 'sofa', type: 'sofa', name: '双人沙发', x: -0.8, z: -1.9, w: 2.3, d: 0.95, h: 0.86, rot: 0 },
  { id: 'table', type: 'coffee-table', name: '圆茶几', x: -0.5, z: 0, w: 1.05, d: 1.05, h: 0.42, rot: 0 },
  { id: 'green', type: 'green-chair', name: '我的绿色办公椅', x: 1.3, z: 0.6, w: 0.72, d: 0.75, h: 1.14, rot: -30 },
  { id: 'desk', type: 'desk', name: '木色边桌', x: 2.7, z: -1.6, w: 1.2, d: 0.6, h: 0.76, rot: 0 },
  { id: 'plant', type: 'plant', name: '绿植', x: -2.7, z: -1.9, w: 0.75, d: 0.75, h: 1.7, rot: 0 },
];
export const lens = { fov: 29, near: .025, far: 90, aim: {x:0,y:(target.y1+target.y2)/2,z:target.z} };
export const exhibit = {type:'crescent',name:'弦月 · 发布会展椅',w:.80,d:.80,h:.85}
export const cloneLayout = (items) => items.map((item) => ({ ...item }));
