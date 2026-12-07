/** A resolved value in a context; the box lets a context hold `null` as a real value and still tell "no provider" apart. */
export interface IResolved<T> {
  value: T;
}
