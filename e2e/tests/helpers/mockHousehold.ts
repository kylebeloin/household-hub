import type { Page, Route } from "@playwright/test";

/**
 * A fixed household served from `page.route`, so screenshot tests run against
 * the production preview without the dev stack. Every response matches the
 * frontend's zod schemas; unlisted GETs return an empty list.
 */
export const mockNow = "2026-05-14T13:30:00.000Z";
export const mockTimeZone = "America/New_York";

const created = "2026-05-01T12:00:00.000Z";
const householdId = "00000000-0000-4000-8000-000000000001";
const alex = "00000000-0000-4000-8000-0000000000a1";
const sam = "00000000-0000-4000-8000-0000000000a2";
const jo = "00000000-0000-4000-8000-0000000000a3";
const family = "00000000-0000-4000-8000-0000000000c1";
const school = "00000000-0000-4000-8000-0000000000c2";
const todoList = "00000000-0000-4000-8000-0000000000d1";
export const mockGroceryListId = "00000000-0000-4000-8000-0000000000e1";

const settings = (color: string | null) => ({
  color,
  avatarUrl: null,
  timezone: null,
  hiddenCalendarIds: [],
});

const user = {
  id: alex,
  householdId,
  email: "alex@household.test",
  displayName: "Alex",
  role: "admin",
  createdAt: created,
  settings: settings("#2f6fd6"),
};

const members = [
  { ...user, settings: settings("#2f6fd6") },
  {
    id: sam,
    email: "sam@household.test",
    displayName: "Sam",
    role: "member",
    settings: settings(null),
  },
  {
    id: jo,
    email: "jo@household.test",
    displayName: "Jo",
    role: "member",
    settings: settings("#e0a526"),
  },
].map(({ id, email, displayName, role, settings }) => ({
  id,
  email,
  displayName,
  role,
  settings,
}));

const calendar = (id: string, name: string, color: string) => ({
  id,
  householdId,
  ownerUserId: null,
  name,
  color,
  source: "local",
  readOnly: false,
  createdAt: created,
  updatedAt: created,
});

const base = {
  location: null,
  timezone: mockTimeZone,
  rrule: null,
  createdBy: alex,
  createdAt: created,
  updatedAt: created,
};

const timed = (
  n: number,
  calendarId: string,
  title: string,
  startsAt: string,
  endsAt: string,
  attendeeUserIds: string[],
) => ({
  ...base,
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
  calendarId,
  title,
  attendeeUserIds,
  allDay: false,
  startsAt,
  endsAt,
  originalStart: startsAt,
});

const allDay = (
  n: number,
  calendarId: string,
  title: string,
  startDate: string,
  endDate: string,
) => ({
  ...base,
  id: `00000000-0000-4000-8000-0000000001${String(n).padStart(2, "0")}`,
  calendarId,
  title,
  attendeeUserIds: [],
  allDay: true,
  startDate,
  endDate,
  originalStart: startDate,
});

const events = [
  allDay(1, family, "Grandma visiting", "2026-05-14", "2026-05-16"),
  timed(
    2,
    school,
    "School drop-off",
    "2026-05-14T12:15:00Z",
    "2026-05-14T12:45:00Z",
    [sam],
  ),
  timed(3, family, "Dentist", "2026-05-14T15:00:00Z", "2026-05-14T16:00:00Z", [
    alex,
    jo,
  ]),
  timed(
    4,
    family,
    "Dinner at Nana's",
    "2026-05-14T22:00:00Z",
    "2026-05-15T00:00:00Z",
    [alex, sam, jo],
  ),
  timed(
    5,
    school,
    "Soccer practice",
    "2026-05-15T21:00:00Z",
    "2026-05-15T22:30:00Z",
    [jo],
  ),
  timed(
    6,
    family,
    "Farmers market",
    "2026-05-16T14:00:00Z",
    "2026-05-16T15:30:00Z",
    [],
  ),
  timed(
    7,
    school,
    "Parent-teacher night",
    "2026-05-20T23:00:00Z",
    "2026-05-21T00:30:00Z",
    [alex],
  ),
  allDay(8, family, "Long weekend", "2026-05-23", "2026-05-26"),
];

const todo = (
  n: number,
  title: string,
  assigneeUserId: string | null,
  completedAt: string | null = null,
  dueAt: string | null = null,
) => ({
  id: `00000000-0000-4000-8000-0000000002${String(n).padStart(2, "0")}`,
  listId: todoList,
  title,
  assigneeUserId,
  createdBy: alex,
  completedAt,
  completedBy: completedAt ? alex : null,
  dueAt,
  createdAt: created,
  updatedAt: created,
});

const todos = [
  todo(1, "Book the plumber", alex, null, "2026-05-13T21:00:00.000Z"),
  todo(2, "Return library books", sam, null, "2026-05-16T21:00:00.000Z"),
  todo(3, "Sign the field-trip form", null),
  todo(4, "Renew car registration", jo),
  todo(5, "Order birthday cake", alex, "2026-05-14T12:00:00.000Z"),
];

const groceryItem = (
  n: number,
  name: string,
  quantity: string | null,
  category: string | null,
  checkedAt: string | null = null,
) => ({
  id: `00000000-0000-4000-8000-0000000003${String(n).padStart(2, "0")}`,
  listId: mockGroceryListId,
  name,
  quantity,
  category,
  addedBy: alex,
  checkedAt,
  checkedBy: checkedAt ? alex : null,
  createdAt: created,
  updatedAt: created,
});

const groceryItems = [
  groceryItem(1, "Bananas", "6", "Produce"),
  groceryItem(2, "Spinach", null, "Produce"),
  groceryItem(3, "Milk", "2 L", "Dairy"),
  groceryItem(4, "Greek yogurt", null, "Dairy", "2026-05-14T13:00:00.000Z"),
  groceryItem(5, "Sourdough", "1 loaf", "Bakery"),
  groceryItem(6, "Coffee beans", null, null),
];

const groceryList = {
  id: mockGroceryListId,
  name: "Weekly shop",
  tag: "Market",
  createdBy: alex,
  completedAt: null,
  completedBy: null,
  createdAt: created,
  updatedAt: created,
  itemCount: groceryItems.length,
  checkedCount: groceryItems.filter((item) => item.checkedAt).length,
};

const occurrence = (
  n: number,
  choreId: string,
  assigneeUserId: string,
  dueDate: string,
) => ({
  id: `00000000-0000-4000-8000-0000000004${String(n).padStart(2, "0")}`,
  choreId,
  assigneeUserId,
  dueDate,
  status: "open",
  resolvedAt: null,
  resolvedBy: null,
  createdAt: created,
  updatedAt: created,
});

const chore = (
  n: number,
  title: string,
  points: number,
  assigneeUserId: string,
  dueDate: string,
) => {
  const id = `00000000-0000-4000-8000-0000000005${String(n).padStart(2, "0")}`;
  return {
    id,
    title,
    points,
    schedule: "fixed",
    rrule: "FREQ=WEEKLY",
    intervalDays: null,
    startsOn: "2026-05-01",
    assignment: "fixed",
    assigneeUserId,
    rotationUserIds: [],
    createdBy: alex,
    createdAt: created,
    updatedAt: created,
    next: occurrence(n, id, assigneeUserId, dueDate),
  };
};

const chores = [
  chore(1, "Take out recycling", 2, sam, "2026-05-14"),
  chore(2, "Water the plants", 1, jo, "2026-05-14"),
  chore(3, "Vacuum the stairs", 3, alex, "2026-05-16"),
];

const dueChores = chores.map(({ title, points, next }) => ({
  ...next,
  title,
  points,
}));

const responses: [RegExp, unknown][] = [
  [/^\/api\/auth\/me$/, user],
  [
    /^\/api\/household$/,
    {
      id: householdId,
      name: "The Parks",
      timezone: mockTimeZone,
      ownerUserId: alex,
    },
  ],
  [/^\/api\/household\/members$/, members],
  [
    /^\/api\/calendars$/,
    [
      calendar(family, "Family", "#2f6fd6"),
      calendar(school, "School", "#e0a526"),
    ],
  ],
  [/^\/api\/events$/, events],
  [/^\/api\/todos$/, todos],
  [
    /^\/api\/todos\/lists$/,
    [
      {
        id: todoList,
        householdId,
        name: "Household",
        isDefault: true,
        createdAt: created,
        updatedAt: created,
      },
    ],
  ],
  [/^\/api\/grocery-lists$/, [groceryList]],
  [/^\/api\/grocery-lists\/tags$/, ["Market"]],
  [
    new RegExp(`^/api/grocery-lists/${mockGroceryListId}$`),
    { ...groceryList, items: groceryItems },
  ],
  [/^\/api\/chores$/, chores],
  [/^\/api\/chores\/due$/, dueChores],
  [
    /^\/api\/jobs\/summary$/,
    { queued: 0, running: 0, completed: 0, failed: 0 },
  ],
];

function fulfil(route: Route) {
  const { pathname } = new URL(route.request().url());
  if (route.request().method() !== "GET") return route.fulfill({ status: 405 });
  const body = responses.find(([path]) => path.test(pathname))?.[1] ?? [];
  return route.fulfill({
    json: body,
    headers: {
      "X-Session-Expires-At": String(Date.parse(mockNow) / 1000 + 86_400),
    },
  });
}

/** Serves the mock household and fixes the clock at `mockNow`. */
export async function mockHousehold(page: Page) {
  await page.clock.setFixedTime(mockNow);
  await page.route("**/api/**", fulfil);
}
