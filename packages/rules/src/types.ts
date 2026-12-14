export type Res = 'timber' | 'concrete' | 'power' | 'food' | 'steel';
export type Terrain = Res | 'desert';
export type PortType = Res | 'any';
export type Build = 'road' | 'town' | 'city' | 'venture';
export type DevKind = 'crew' | 'grant' | 'drop' | 'takeover' | 'vp';
export type Cards = Partial<Record<Res, number>>;

/** Bot strength: 1 Rookie, 2 Builder, 3 Tycoon. */
export type BotLevel = 1 | 2 | 3;

export interface Hex { x: number; y: number; row: number; verts: number[]; nb: number[]; type: Terrain; num: number }
export interface Vert { x: number; y: number; hexes: number[]; adj: number[]; edges: number[]; owner: number; city: boolean; port: PortType | null }
export interface Edge { a: number; b: number; hexes: number[]; owner: number }
export interface Port { edge: number; type: PortType }

/** A Venture card in a hand: t = the turn it was bought (it can't be played that turn), lm = Landmark name. */
export interface DevCard { k: DevKind; t: number; lm: string | null }
