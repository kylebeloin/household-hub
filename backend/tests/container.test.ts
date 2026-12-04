import assert from "node:assert/strict";
import { test } from "node:test";
import { Container, Token } from "../src/container";

const dependency = new Token<{ id: number }>("dependency");
const consumer = new Token<{ dependency: { id: number } }>("consumer");

function counted() {
  let created = 0;
  const container = new Container()
    .singleton(dependency, () => ({ id: ++created }))
    .transient(consumer, (c) => ({ dependency: c.resolve(dependency) }));
  return { container, created: () => created };
}

test("singleton is created once and injected into dependants", () => {
  const { container, created } = counted();
  const a = container.resolve(consumer);
  const b = container.resolve(consumer);
  assert.notEqual(a, b);
  assert.equal(a.dependency, b.dependency);
  assert.equal(created(), 1);
});

test("transient is created on every resolve", () => {
  let created = 0;
  const container = new Container().transient(dependency, () => ({
    id: ++created,
  }));
  assert.notEqual(container.resolve(dependency), container.resolve(dependency));
  assert.equal(created, 2);
});

test("scoped is shared within a scope and distinct between scopes", () => {
  let created = 0;
  const container = new Container().scoped(dependency, () => ({
    id: ++created,
  }));
  const first = container.createScope();
  const second = container.createScope();
  assert.equal(first.resolve(dependency), first.resolve(dependency));
  assert.notEqual(first.resolve(dependency), second.resolve(dependency));
  assert.throws(() => container.resolve(dependency), /outside a scope/);
});

test("singleton cannot capture a scoped dependency", () => {
  const container = new Container()
    .scoped(dependency, () => ({ id: 1 }))
    .singleton(consumer, (c) => ({ dependency: c.resolve(dependency) }));
  assert.throws(
    () => container.createScope().resolve(consumer),
    /outside a scope/,
  );
});

test("class constructors work as keys", () => {
  class Clock {}
  const container = new Container().singleton(Clock, () => new Clock());
  assert.equal(container.resolve(Clock), container.resolve(Clock));
});

test("unregistered and circular services fail with a clear error", () => {
  const container = new Container()
    .singleton(dependency, (c) => ({ id: c.resolve(consumer).dependency.id }))
    .singleton(consumer, (c) => ({ dependency: c.resolve(dependency) }));
  assert.throws(
    () => container.resolve(new Token("missing")),
    /No registration for missing/,
  );
  assert.throws(() => container.resolve(dependency), /Circular dependency/);
});

test("overriding after resolution is rejected", () => {
  const { container } = counted();
  container.resolve(dependency);
  assert.throws(
    () => container.singleton(dependency, () => ({ id: 0 })),
    /already resolved/,
  );
});

test("dispose runs in reverse order of creation", async () => {
  const order: string[] = [];
  const a = new Token<string>("a");
  const b = new Token<string>("b");
  const container = new Container()
    .singleton(a, () => "a", { dispose: () => order.push("a") })
    .singleton(b, (c) => c.resolve(a) + "b", {
      dispose: () => order.push("b"),
    });
  container.resolve(b);
  await container.dispose();
  assert.deepEqual(order, ["b", "a"]);
});
