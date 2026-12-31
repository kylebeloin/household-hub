import { useId, useState } from "react";
import type { IChore } from "../../../models";
import { pageRefreshMs } from "../../../utils/resource";
import {
  useChoresViewModel,
  type IChoreDraft,
  type IChoreRow,
} from "../../../view-models/chore";
import { AddButton } from "../../actions/AddButton";
import { RowMenu } from "../../actions/RowMenu";
import { Card } from "../../content/Card";
import { PageCard } from "../../content/PageCard";
import { EditIcon, TrashIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { ConfirmDialog } from "../../overlays";
import { AvatarStack } from "../../user/AvatarStack";
import { MemberAvatar } from "../../user/MemberAvatar";
import { ChoreBoundary } from "../ChoreBoundary";
import { ChoreDialog } from "../ChoreDialog";
import { DueChoreList } from "../DueChoreList";
import { ChoresFallback } from "./Fallback";
import styles from "./styles.module.css";

/** Which chore the dialog edits: `null` adds a new one. */
interface IEditing {
  chore: IChore | null;
  draft: IChoreDraft;
}

function Assignment({ row }: { row: IChoreRow }) {
  return row.turns.length > 1 ? (
    <AvatarStack
      members={row.turns}
      label={row.assignment}
      activeId={row.assignee?.id}
    />
  ) : (
    <MemberAvatar member={row.assignee} label={row.assignment} />
  );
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
        <h2 className={styles.firstSubheading} id={`${id}-due`}>
          Due now
        </h2>
        <Card as="div">
          <DueChoreList
            items={vm.due}
            commands={vm.commands}
            empty="Nothing due. Nice work."
          />
        </Card>
      </section>

      <section aria-labelledby={`${id}-all`}>
        <h2 className={styles.subheading} id={`${id}-all`}>
          All chores
        </h2>
        {vm.chores.length ? (
          <ul className={styles.list}>
            {vm.chores.map((row) => (
              <li className={styles.item} key={row.chore.id}>
                <div className={styles.text}>
                  <span className={styles.title}>{row.chore.title}</span>
                  <span className={styles.meta}>
                    {row.schedule} · {row.next}
                  </span>
                </div>
                <Assignment row={row} />
                <div className={styles.actions}>
                  <RowMenu
                    title={row.chore.title}
                    disabled={vm.disabled}
                    actions={[
                      {
                        label: "Edit",
                        icon: <EditIcon />,
                        onSelect: () =>
                          setEditing({
                            chore: row.chore,
                            draft: vm.draftOf(row.chore),
                          }),
                      },
                      {
                        label: "Remove",
                        icon: <TrashIcon />,
                        danger: true,
                        onSelect: () => {
                          setArchiveError("");
                          setArchiving(row.chore);
                        },
                      },
                    ]}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No chores yet.</p>
        )}
      </section>

      <AddButton
        label="Add a chore"
        onClick={() => setEditing({ chore: null, draft: vm.newDraft() })}
      />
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
  return (
    <PageCard className={styles.card} title="Chores">
      <ChoreBoundary fallback={<ChoresFallback />} refreshEvery={pageRefreshMs}>
        <ChoreWorkspace />
      </ChoreBoundary>
    </PageCard>
  );
}
