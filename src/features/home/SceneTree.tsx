import type { Tree } from '../../../shared/tree';
import { TreeView } from '../tree/TreeView';

/** Kaya's own tree in the home scene, on its canvas (1000 × 1200). */
export function SceneTree({ tree, jiggling = false }: { tree: Tree; jiggling?: boolean }) {
  return (
    <g data-testid="scene-tree">
      <TreeView tree={tree} jiggling={jiggling} />
    </g>
  );
}
