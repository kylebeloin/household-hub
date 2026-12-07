/** A timed block on one day, in minutes from that day's midnight. */
export interface ITimedSlot {
  start: number;
  end: number;
}

export interface ISlotPlacement {
  /** Zero-based column within its cluster of overlapping blocks. */
  column: number;
  /** Columns in that cluster; each block is `1 / columns` wide. */
  columns: number;
}

/**
 * Places overlapping blocks side by side. Blocks are taken in start order and
 * put in the first column that is free; every block in a run of overlaps
 * shares that run's column count.
 */
export function placeSlots<T extends ITimedSlot>(slots: T[]): ISlotPlacement[] {
  const order = slots
    .map((slot, index) => ({ slot, index }))
    .sort((a, b) => a.slot.start - b.slot.start || b.slot.end - a.slot.end);
  const placements: ISlotPlacement[] = new Array(slots.length);
  let cluster: number[] = [];
  let columnEnds: number[] = [];
  let clusterEnd = -1;

  const closeCluster = () => {
    for (const index of cluster) placements[index].columns = columnEnds.length;
    cluster = [];
    columnEnds = [];
  };

  for (const { slot, index } of order) {
    if (slot.start >= clusterEnd) closeCluster();
    let column = columnEnds.findIndex((end) => end <= slot.start);
    if (column === -1) column = columnEnds.push(slot.end) - 1;
    else columnEnds[column] = slot.end;
    placements[index] = { column, columns: 0 };
    cluster.push(index);
    clusterEnd = Math.max(clusterEnd, slot.end);
  }
  closeCluster();
  return placements;
}
