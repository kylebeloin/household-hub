/** Runtime key for a service that has no class of its own, such as an interface. */
export class Token<T> {
  /** Phantom member so `resolve(token)` infers `T`. */
  declare readonly type: T;

  constructor(readonly description: string) {}
}

export type Constructor<T> = abstract new (...args: never[]) => T;
export type ServiceKey<T> = Token<T> | Constructor<T>;

export interface IResolver {
  resolve<T>(key: ServiceKey<T>): T;
}

export interface IRegistrationOptions<T> {
  /** Runs when the owning container is disposed. */
  dispose?: (instance: T) => unknown;
}

type Lifetime = "singleton" | "scoped" | "transient";

interface IRegistration<T> {
  lifetime: Lifetime;
  factory: (resolver: IResolver) => T;
  options: IRegistrationOptions<T>;
}

function describe(key: ServiceKey<unknown>): string {
  return key instanceof Token ? key.description : key.name;
}

/**
 * Resolves services together with their dependencies.
 * - singleton: one instance for the whole application.
 * - scoped: one instance per scope from `createScope()`.
 * - transient: a new instance on every resolve.
 * A singleton cannot depend on a scoped service.
 */
export class Container implements IResolver {
  private readonly registrations: Map<object, IRegistration<unknown>>;
  private readonly instances = new Map<object, unknown>();
  private readonly disposers: Array<() => unknown> = [];
  private readonly resolving = new Set<object>();
  private readonly root: Container;

  constructor(parent?: Container) {
    this.root = parent?.root ?? this;
    this.registrations = parent?.registrations ?? new Map();
  }

  singleton<T>(
    key: ServiceKey<T>,
    factory: (resolver: IResolver) => T,
    options: IRegistrationOptions<T> = {},
  ): this {
    return this.register("singleton", key, factory, options);
  }

  scoped<T>(
    key: ServiceKey<T>,
    factory: (resolver: IResolver) => T,
    options: IRegistrationOptions<T> = {},
  ): this {
    return this.register("scoped", key, factory, options);
  }

  transient<T>(
    key: ServiceKey<T>,
    factory: (resolver: IResolver) => T,
    options: IRegistrationOptions<T> = {},
  ): this {
    return this.register("transient", key, factory, options);
  }

  resolve<T>(key: ServiceKey<T>): T {
    const registration = this.registrations.get(key) as
      | IRegistration<T>
      | undefined;
    if (!registration) {
      throw new Error(`No registration for ${describe(key)}`);
    }
    if (registration.lifetime === "scoped" && this === this.root) {
      throw new Error(
        `Scoped service ${describe(key)} cannot be resolved outside a scope`,
      );
    }
    const owner = registration.lifetime === "singleton" ? this.root : this;
    if (registration.lifetime === "transient") {
      return owner.create(key, registration);
    }
    if (owner.instances.has(key)) return owner.instances.get(key) as T;
    const instance = owner.create(key, registration);
    owner.instances.set(key, instance);
    return instance;
  }

  createScope(): Container {
    return new Container(this.root);
  }

  /** Disposes created instances in reverse order of creation. */
  async dispose(): Promise<void> {
    while (this.disposers.length > 0) {
      await this.disposers.pop()?.();
    }
    this.instances.clear();
  }

  private register<T>(
    lifetime: Lifetime,
    key: ServiceKey<T>,
    factory: (resolver: IResolver) => T,
    options: IRegistrationOptions<T>,
  ): this {
    if (this.root.instances.has(key)) {
      throw new Error(`${describe(key)} was already resolved`);
    }
    this.registrations.set(key, {
      lifetime,
      factory,
      options,
    } as IRegistration<unknown>);
    return this;
  }

  private create<T>(key: ServiceKey<T>, registration: IRegistration<T>): T {
    if (this.resolving.has(key)) {
      throw new Error(`Circular dependency while resolving ${describe(key)}`);
    }
    this.resolving.add(key);
    try {
      const instance = registration.factory(this);
      const { dispose } = registration.options;
      if (dispose) this.disposers.push(() => dispose(instance));
      return instance;
    } finally {
      this.resolving.delete(key);
    }
  }
}
