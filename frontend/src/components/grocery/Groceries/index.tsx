import { useId, useState } from "react";
import { pageRefreshMs } from "../../../utils/resource";
import {
  useGroceryOverviewViewModel,
  useGrocerySearchViewModel,
} from "../../../view-models/grocery";
import { useFormInput } from "../../../view-models/useFormInput";
import { AddButton } from "../../actions/AddButton";
import { IconButton } from "../../actions/IconButton";
import { SearchIcon } from "../../icons";
import { useNotifyError } from "../../notifications";
import { Modal } from "../../overlays";
import { GroceryListSummary } from "../GroceryListSummary";
import { GroceryOverviewBoundary } from "../GroceryOverviewBoundary";
import { NewGroceryListForm } from "../NewGroceryListForm";
import { GroceriesFallback } from "./Fallback";
import type { IGrocerySearchFormInputs } from "./IGrocerySearchFormInputs";
import { PageTitle } from "../../navigation/PageTitle";
import { Card } from "../../content/Card";
import styles from "./styles.module.css";

type Search = ReturnType<typeof useGrocerySearchViewModel>;

interface IGroceryWorkspaceProps {
  search: Search;
}

function GroceryWorkspace({ search }: IGroceryWorkspaceProps) {
  const vm = useGroceryOverviewViewModel();
  const notifyError = useNotifyError();
  const id = useId();
  const [adding, setAdding] = useState(false);
  const { values, bind } = useFormInput<IGrocerySearchFormInputs>({
    query: search.query,
  });

  async function act(run: () => Promise<string | null>) {
    const error = await run();
    if (error) notifyError("grocery-start", error);
  }

  return (
    <>
      <section aria-labelledby={`${id}-open`}>
        <h2 className={styles.firstSubheading} id={`${id}-open`}>
          Open lists
        </h2>
        {vm.open.length ? (
          <ul className={styles.list}>
            {vm.open.map((list) => (
              <li className={styles.item} key={list.id}>
                <GroceryListSummary list={list} />
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No open lists.</p>
        )}
      </section>

      <AddButton label="Start a list" onClick={() => setAdding(true)} />
      <Modal
        open={adding}
        title="Start a list"
        onClose={() => setAdding(false)}
      >
        {vm.tags.length > 0 && (
          <div
            className={styles.chips}
            role="group"
            aria-label="Start from the last trip with a tag"
          >
            {vm.tags.map((tag) => (
              <button
                className={styles.button}
                type="button"
                key={tag}
                disabled={vm.disabled}
                onClick={() => void act(() => vm.startFromTag(tag))}
              >
                Last {tag}
              </button>
            ))}
          </div>
        )}
        <NewGroceryListForm tags={vm.tags} onCreate={vm.create} />
      </Modal>

      <section aria-labelledby={`${id}-past`}>
        <h2 className={styles.subheading} id={`${id}-past`}>
          Past trips
        </h2>
        <form
          className={styles.search}
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            search.search(values.query);
          }}
        >
          <input
            className={styles.searchInput}
            type="search"
            aria-label="Search past trips by name or tag"
            placeholder="Name or tag"
            maxLength={100}
            {...bind("query")}
          />
          <IconButton label="Search" type="submit">
            <SearchIcon />
          </IconButton>
        </form>
        <div
          className={search.isSearching ? styles.pending : undefined}
          aria-busy={search.isSearching}
        >
          {vm.completed.length ? (
            <ul className={styles.list}>
              {vm.completed.map((list) => (
                <li className={styles.item} key={list.id}>
                  <GroceryListSummary list={list} />
                  <button
                    className={styles.button}
                    type="button"
                    disabled={vm.disabled}
                    aria-label={`Shop again from ${list.name}`}
                    onClick={() => void act(() => vm.copy(list))}
                  >
                    Shop again
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.empty}>
              {search.query
                ? `No past trips match “${search.query}”.`
                : "No completed trips yet."}
            </p>
          )}
        </div>
      </section>
    </>
  );
}

export function Groceries() {
  const id = useId();
  const search = useGrocerySearchViewModel();
  return (
    <Card className={styles.card} aria-labelledby={id}>
      <PageTitle id={id}>Groceries</PageTitle>
      <GroceryOverviewBoundary
        query={search.query}
        fallback={<GroceriesFallback />}
        refreshEvery={pageRefreshMs}
      >
        <GroceryWorkspace search={search} />
      </GroceryOverviewBoundary>
    </Card>
  );
}
