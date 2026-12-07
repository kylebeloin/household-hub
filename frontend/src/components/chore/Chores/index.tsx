import { useId, useState } from "react";
import type { IChore } from "../../../models";
import {
  useChoresViewModel,
  type IChoreDraft,
} from "../../../view-models/chore";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog } from "../../overlays";
import { ChoreBoundary } from "../ChoreBoundary";
import { ChoreDialog } from "../ChoreDialog";
import { DueChoreList } from "../DueChoreList";
import { ChoresFallback } from "./Fallback";
import { PageTitle } from "../../navigation/PageTitle";
import styles from "./styles.module.css";

/** Which chore the dialog edits: `null` adds a new one. */
interface IEditing {
  chore: IChore | null;
  draft: IChoreDraft;
}

function ChoreWorkspace() {
  const vm = useChoresViewModel();
  const notifyError = useNotifyError();
  const id = useId();
  const [editing, setEditing] = useState<IEditing | null>(null);
  const [archiving, setArchiving] = useState<IChore | null>(null);
  const [archiveError, setArchiveError] = useState("");

  return (
    <>
      <section aria-labelledby={`${id}-due`}>
        <div className={styles.toolbar}>
          <h2 className={styles.subheading} id={`${id}-due`}>
            Due now
          </h2>
          <button
            className={styles.button}
            type="button"
            disabled={vm.isRefreshing}
            onClick={vm.refresh}
          >
            Refresh
          </button>
        </div>
        <DueChoreList
          items={vm.due}
          commands={vm.commands}
          empty="Nothing due. Nice work."
        />
      </section>

      <section aria-labelledby={`${id}-all`}>
        <div className={styles.toolbar}>
          <h2 className={styles.subheading} id={`${id}-all`}>
            All chores
          </h2>
          <button
            className={styles.primary}
            type="button"
            onClick={() => setEditing({ chore: null, draft: vm.newDraft() })}
          >
            Add chore
          </button>
        </div>
        {vm.chores.length ? (
          <ul className={styles.list}>
            {vm.chores.map((row) => (
              <li className={styles.item} key={row.chore.id}>
                <div className={styles.text}>
                  <span className={styles.title}>{row.chore.title}</span>
                  <span className={styles.meta}>
                    {row.schedule} · {row.assignment}
                  </span>
                  <span className={styles.meta}>{row.next}</span>
                </div>
                <div className={styles.actions}>
                  <button
                    className={styles.button}
                    type="button"
                    disabled={vm.disabled}
                    aria-label={`Edit ${row.chore.title}`}
                    onClick={() =>
                      setEditing({
                        chore: row.chore,
                        draft: vm.draftOf(row.chore),
                      })
                    }
                  >
                    Edit
                  </button>
                  <button
                    className={styles.button}
                    type="button"
                    disabled={vm.disabled}
                    aria-label={`Remove ${row.chore.title}`}
                    onClick={() => {
                      setArchiveError("");
                      setArchiving(row.chore);
                    }}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No chores yet.</p>
        )}
      </section>

      <ChoreDialog
        key={editing?.chore?.id ?? "new"}
        open={editing !== null}
        title={editing?.chore ? "Edit chore" : "Add a chore"}
        initial={editing?.draft ?? vm.newDraft()}
        members={vm.members}
        repeatChoices={vm.repeatChoices}
        onSave={(draft) => vm.save(draft, editing?.chore?.id ?? null)}
        onDone={() => setEditing(null)}
      />
      <ConfirmDialog
        open={archiving !== null}
        title="Remove this chore?"
        message={`“${archiving?.title ?? ""}” will stop coming up. Its history is kept.`}
        confirmLabel="Remove chore"
        destructive
        pending={vm.disabled}
        error={archiveError}
        onConfirm={() => {
          if (!archiving) return;
          void vm.archive(archiving.id).then((error) => {
            if (error) {
              setArchiveError(error);
              notifyError(`chore-archive-${archiving.id}`, error);
            } else setArchiving(null);
          });
        }}
        onCancel={() => setArchiving(null)}
      />
    </>
  );
}

export function Chores() {
  const id = useId();
  return (
    <section className={styles.card} aria-labelledby={id}>
      <PageTitle id={id}>Chores</PageTitle>
      <ChoreBoundary fallback={<ChoresFallback />}>
        <ChoreWorkspace />
      </ChoreBoundary>
    </section>
  );
}
