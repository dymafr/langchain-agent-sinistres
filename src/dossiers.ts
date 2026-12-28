// Les dossiers que l'expert peut ouvrir, et ce qu'ils sont en vrai.
import path from "node:path";
import {
  CompositeBackend, FilesystemBackend, StateBackend,
} from "deepagents";

const disque = (dossier: string) => new FilesystemBackend({
  rootDir: path.resolve(dossier),
  virtualMode: true, // sans cela, « .. » sort du dossier
});

export const dossiers = new CompositeBackend(
  new StateBackend(), // tout le reste : le brouillon, dans l'état
  {
    "/pieces/": disque("donnees/expertise"),
    "/conditions/": disque("donnees/documents"),
    "/competences/": disque("competences"),
    "/rapports/": disque("rapports"),
  },
);
