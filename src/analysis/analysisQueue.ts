/**
 * Priority-aware scheduler for progressive Stockfish game analysis.
 * Tracks positions `0..totalPlies` (index 0 = starting FEN, index k = after ply k).
 * Supports jumping a selected ply (requiring both `ply - 1` and `ply`) ahead of
 * the remaining sequential sweep without losing track of already-completed positions.
 */
export class AnalysisPriorityQueue {
  readonly totalPlies: number;
  readonly totalPositions: number;
  private completed: boolean[];
  private priorityQueue: number[] = [];

  constructor(totalPlies: number) {
    this.totalPlies = Math.max(0, totalPlies);
    this.totalPositions = this.totalPlies + 1;
    this.completed = new Array<boolean>(this.totalPositions).fill(false);
  }

  /**
   * Returns the ordered position indices required for a given ply:
   * - ply 0 -> [0]
   * - ply k (1..totalPlies) -> [k - 1, k]
   */
  getRequiredPositionsForPly(ply: number): number[] {
    if (ply <= 0) return [0];
    const clamped = Math.min(this.totalPlies, ply);
    const list: number[] = [];
    if (clamped - 1 >= 0) list.push(clamped - 1);
    list.push(clamped);
    return list;
  }

  /**
   * Moves the positions needed for `ply` to the front of the analysis queue.
   * Replaces any previous unstarted priority request so the user's latest click wins immediately.
   */
  prioritizePly(ply: number): number[] {
    const needed = this.getRequiredPositionsForPly(ply).filter(
      (idx) => idx >= 0 && idx < this.totalPositions && !this.completed[idx]
    );
    this.priorityQueue = needed;
    return needed;
  }

  /**
   * Returns the next uncompleted position index to evaluate:
   * prioritized user selection first, otherwise lowest uncompleted sequential index.
   */
  nextIndex(): number | null {
    while (this.priorityQueue.length > 0) {
      const idx = this.priorityQueue[0];
      if (!this.completed[idx]) {
        return idx;
      }
      this.priorityQueue.shift();
    }

    for (let i = 0; i < this.totalPositions; i++) {
      if (!this.completed[i]) {
        return i;
      }
    }
    return null;
  }

  markCompleted(posIndex: number): void {
    if (posIndex < 0 || posIndex >= this.totalPositions) return;
    this.completed[posIndex] = true;
    this.priorityQueue = this.priorityQueue.filter((idx) => idx !== posIndex);
  }

  isPositionCompleted(posIndex: number): boolean {
    if (posIndex < 0 || posIndex >= this.totalPositions) return false;
    return this.completed[posIndex];
  }

  isPlyReady(ply: number): boolean {
    const req = this.getRequiredPositionsForPly(ply);
    return req.every((idx) => this.completed[idx]);
  }

  getCompletedPositionsCount(): number {
    let count = 0;
    for (let i = 0; i < this.totalPositions; i++) {
      if (this.completed[i]) count += 1;
    }
    return count;
  }

  getCompletedMovesCount(): number {
    let count = 0;
    for (let ply = 1; ply <= this.totalPlies; ply++) {
      if (this.completed[ply - 1] && this.completed[ply]) {
        count += 1;
      }
    }
    return count;
  }

  isAllDone(): boolean {
    for (let i = 0; i < this.totalPositions; i++) {
      if (!this.completed[i]) return false;
    }
    return true;
  }
}
