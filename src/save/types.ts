/** Records kept in the browser. Bump DB_VERSION and add a migration when a shape changes. */

export interface Checkpoint {
  runId: number;
  time: number;
  zone: string;
  x: number; y: number; z: number;
  yaw: number; pitch: number;
  letterRead: boolean;
  /** World state that must survive a reload within a run, by key. */
  changes: Record<string, number>;
  director: DirectorMemory;
}

export interface DirectorMemory {
  counts: Record<string, number>;
  lastAt: Record<string, number>;
  quietUntil: number;
}

export interface RunRecord { id?: number; startedAt: number; endedAt: number | null; seconds: number }

/** Something that happened and might matter later. */
export interface EventRecord {
  id?: number;
  runId: number;
  type: string;
  time: number;
  zone: string;
  x: number; y: number; z: number;
  witnessed: boolean;
}

/** Where the player walked: x, y, z, yaw per sample. Later runs can replay it as an apparition. */
export interface TrailRecord { runId: number; interval: number; zone: string; samples: Float32Array }

/** A picture of somewhere the player has been. Never leaves the device. */
export interface PhotoRecord { id?: number; runId: number; time: number; zone: string; place: string | null; image: Blob }
