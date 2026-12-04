import "reflect-metadata";

/** `admin` implies `protected`. */
export type Guard = "protected" | "admin";

const guardKey = Symbol("controller:guard");
const rank: Record<Guard, number> = { protected: 1, admin: 2 };

interface IGuardDecorator {
  (target: object): void;
  (
    target: object,
    propertyKey: string | symbol,
    descriptor: PropertyDescriptor,
  ): void;
}

function guard(level: Guard): IGuardDecorator {
  return (target: object, propertyKey?: string | symbol): void => {
    const current = (
      propertyKey === undefined
        ? Reflect.getOwnMetadata(guardKey, target)
        : Reflect.getOwnMetadata(guardKey, target, propertyKey)
    ) as Guard | undefined;
    if (current && rank[current] >= rank[level]) return;
    if (propertyKey === undefined) {
      Reflect.defineMetadata(guardKey, level, target);
    } else {
      Reflect.defineMetadata(guardKey, level, target, propertyKey);
    }
  };
}

/** Requires a signed-in user. On a class it applies to every route. */
export function Protected(): IGuardDecorator {
  return guard("protected");
}

/** Requires a signed-in admin. On a class it applies to every route. */
export function Admin(): IGuardDecorator {
  return guard("admin");
}

/** The strictest guard set on the controller class or on the handler, if any. */
export function getGuard(
  controller: object,
  handlerName: string | symbol,
): Guard | undefined {
  const onClass = Reflect.getMetadata(guardKey, controller.constructor) as
    | Guard
    | undefined;
  const onHandler = Reflect.getMetadata(guardKey, controller, handlerName) as
    | Guard
    | undefined;
  return [onClass, onHandler]
    .filter((level) => level !== undefined)
    .sort((a, b) => rank[b] - rank[a])[0];
}
