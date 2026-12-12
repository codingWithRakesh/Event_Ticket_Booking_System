import { expect, it } from "vitest";
import { api, account, event, input } from "../helpers.js";
it("creates, searches, paginates, edits and cancels events with admin permissions", async () => {
  const admin = await account("ADMIN");
  const user = await account();
  const id = await event(admin.auth);
  await event(admin.auth);
  await api
    .post("/api/events")
    .set("Authorization", user.auth)
    .send(input())
    .expect(403);
  await api
    .post("/api/events")
    .set("Authorization", admin.auth)
    .send(input(-1))
    .expect(400);
  const list = await api.get("/api/events?page=2&limit=1").expect(200);
  expect(list.body.data.events).toHaveLength(1);
  const detail = await api.get("/api/events/" + id).expect(200);
  expect(detail.body.data.available_tickets).toBe(10);
  const found = await api
    .get("/api/events/search?title=music&venue=kol")
    .expect(200);
  expect(found.body.data.events).toHaveLength(2);
  expect(
    (await api.get("/api/events/search?q=absent")).body.data.events,
  ).toHaveLength(0);
  await api
    .put("/api/events/" + id)
    .set("Authorization", admin.auth)
    .send({ total_tickets: 20 })
    .expect(200);
  await api
    .delete("/api/events/" + id)
    .set("Authorization", admin.auth)
    .expect(200);
  await api.get("/api/events/" + id).expect(404);
});
