import { uid } from '@/lib/id';

import { byOrder, nextOrder } from '../order';
import { getState, setState } from '../store';
import { MAIN_GOAL_FOLDER, type Goal, type GoalFolder } from '../types';

/** The folder a goal is shown in. A folder that's gone (deleted on another device) falls back to the main one. */
export function folderIdOf(goal: Pick<Goal, 'folderId'>, folders: GoalFolder[]): string {
  const id = goal.folderId || MAIN_GOAL_FOLDER;
  return folders.some((f) => f.id === id && !f.deletedAt) ? id : MAIN_GOAL_FOLDER;
}

export function addGoalFolder(name: string): GoalFolder {
  const now = Date.now();
  const folder: GoalFolder = { id: uid('gf_'), name: name.trim(), createdAt: now, updatedAt: now, order: nextOrder(getState().goalFolders) };
  setState((s) => ({ goalFolders: [...s.goalFolders, folder] }));
  return folder;
}

export function renameGoalFolder(id: string, name: string) {
  if (!name.trim()) return;
  setState((s) => ({ goalFolders: s.goalFolders.map((f) => (f.id === id ? { ...f, name: name.trim(), updatedAt: Date.now() } : f)) }));
}

/**
 * Delete a folder. Its goals are never deleted with it: they move to the main
 * Goals folder. Returns the moved goal ids, for undo. The main folder can't be deleted.
 */
export function deleteGoalFolder(id: string): string[] {
  if (id === MAIN_GOAL_FOLDER) return [];
  const moved = getState()
    .goals.filter((g) => g.folderId === id)
    .map((g) => g.id);
  const set = new Set(moved);
  const now = Date.now();
  setState((s) => ({
    goalFolders: s.goalFolders.map((f) => (f.id === id ? { ...f, deletedAt: now, updatedAt: now } : f)),
    goals: s.goals.map((g) => (set.has(g.id) ? { ...g, folderId: MAIN_GOAL_FOLDER, updatedAt: now } : g)),
  }));
  return moved;
}

/** Undo a folder delete: bring it back with the goals that were in it. */
export function restoreGoalFolder(id: string, goalIds: string[] = []) {
  const set = new Set(goalIds);
  const now = Date.now();
  setState((s) => ({
    goalFolders: s.goalFolders.map((f) => (f.id === id ? { ...f, deletedAt: null, updatedAt: now } : f)),
    goals: s.goals.map((g) => (set.has(g.id) ? { ...g, folderId: id, updatedAt: now } : g)),
  }));
}

export function moveGoalToFolder(goalId: string, folderId: string) {
  setState((s) => ({ goals: s.goals.map((g) => (g.id === goalId ? { ...g, folderId, updatedAt: Date.now() } : g)) }));
}

export const sortFolders = (folders: GoalFolder[]) => byOrder(folders);
