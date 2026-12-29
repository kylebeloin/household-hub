import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useKeyboardOverlap } from "../../../utils/viewport";
import { IconButton } from "../../actions/IconButton";
import { Form } from "../../forms/Form";
import { FormMessages } from "../../forms/FormMessages";
import { PlusIcon, TagIcon } from "../../icons";
import {
  GroceryItemDetails,
  useAddGroceryItemForm,
  type IAddGroceryItemFormProps,
} from "../AddGroceryItemForm";
import styles from "./styles.module.css";

/**
 * The add field docked under a list, above the tab bar and any keyboard. It
 * keeps focus and clears after each add, so items go in one after another.
 */
export function GroceryQuickAdd(props: IAddGroceryItemFormProps) {
  const { form, values, bind } = useAddGroceryItemForm(props);
  const detailsId = useId();
  const dock = useRef<HTMLDivElement>(null);
  const [details, setDetails] = useState(false);
  const overlap = useKeyboardOverlap(dock);
  const summary = [values.quantity.trim(), values.category.trim()]
    .filter(Boolean)
    .join(" · ");

  useLayoutEffect(() => {
    const element = dock.current;
    const main = element?.closest("main");
    if (!element || !main) return;
    const previous = main.style.scrollPaddingBottom;
    const update = () => {
      main.style.scrollPaddingBottom = `${element.offsetHeight + overlap}px`;
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(element, { box: "border-box" });
    return () => {
      observer.disconnect();
      main.style.scrollPaddingBottom = previous;
    };
  }, [overlap]);

  return (
    <>
      <div
        ref={dock}
        className={styles.dock}
        style={{ "--keyboard-overlap": `${overlap}px` } as CSSProperties}
      >
        <Form {...form} keepEnabledWhilePending>
          {details ? (
            <div className={styles.details} id={detailsId}>
              <GroceryItemDetails categories={props.categories} bind={bind} />
            </div>
          ) : (
            summary && <p className={styles.summary}>{summary}</p>
          )}
          <div className={styles.row}>
            <IconButton
              label="Quantity and category"
              variant="quiet"
              aria-expanded={details}
              aria-controls={details ? detailsId : undefined}
              onClick={() => setDetails((open) => !open)}
            >
              <TagIcon />
            </IconButton>
            <input
              className={styles.input}
              aria-label="Item"
              placeholder="Add an item"
              maxLength={100}
              autoComplete="off"
              enterKeyHint="enter"
              {...bind("name")}
            />
            <IconButton
              label="Add item"
              type="submit"
              variant="primary"
              // Keeps focus, and a phone's keyboard, in the item field.
              onMouseDown={(event) => event.preventDefault()}
            >
              <PlusIcon />
            </IconButton>
          </div>
          <FormMessages />
        </Form>
      </div>
      {overlap > 0 && <div aria-hidden="true" style={{ height: overlap }} />}
    </>
  );
}
