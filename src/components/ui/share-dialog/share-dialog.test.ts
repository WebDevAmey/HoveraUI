import { expect, test } from "vitest";
import { personFromEmail, readPeople, searchPeople, type SharePerson } from "./share-dialog";

const leo: SharePerson = { email: "leo@fern.example", name: "Leo Brandt", hue: 1 };
const known = [leo];

test("reads a messy list", () => {
  const got = readPeople('leo@fern.example, "Ana Souza" <Ana@Harbor.example>;\nLeo Brandt\nnot a person', known);
  expect(got.map((p) => p.person?.email ?? null)).toEqual([leo.email, "ana@harbor.example", leo.email, null]);
  expect(got[1].person?.name).toBe("Ana Souza");
});
test("splits emails joined only by spaces", () => {
  expect(readPeople("a@x.example b@y.example", known)).toHaveLength(2);
});
test("names people from their address", () => {
  expect(personFromEmail("ana.souza@harbor.example").name).toBe("Ana Souza");
});
test("searches first and last names", () => {
  expect(searchPeople("bra", known)).toEqual([leo]);
  expect(searchPeople("ran", known)).toEqual([]);
});
