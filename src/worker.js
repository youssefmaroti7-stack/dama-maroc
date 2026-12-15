import { DurableObject } from "cloudflare:workers";
import { fresh, apply } from "../public/rules.js";

const newId = () => crypto.randomUUID().slice(0, 8);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const room = name => env.ROOM.get(env.ROOM.idFromName(name));
    if (url.pathname === "/match") return Response.json({ room: await room("lobby").match() });
    const m = url.pathname.match(/^\/ws\/([\w-]{4,20})$/);
    if (m && req.headers.get("Upgrade") === "websocket") return room(m[1]).fetch(req);
    return new Response("Not found", { status: 404 });
  }
};

export class Room extends DurableObject {
  // البحث عن خصم (نسخة "lobby" فقط)
  async match() {
    return this.ctx.blockConcurrencyWhile(async () => {
      const w = await this.ctx.storage.get("waiting");
      if (w && await this.env.ROOM.get(this.env.ROOM.idFromName(w)).online() === 1) {
        await this.ctx.storage.delete("waiting");
        return w;
      }
      const id = newId();
      await this.ctx.storage.put("waiting", id);
      return id;
    });
  }
  online(except) {
    return new Set(this.ctx.getWebSockets().filter(w => w !== except)
      .map(w => w.deserializeAttachment().color).filter(Boolean)).size;
  }
  async fetch(req) {
    const token = new URL(req.url).searchParams.get("token") || newId();
    const seats = (await this.ctx.storage.get("seats")) || [];
    let i = seats.indexOf(token);
    if (i < 0 && seats.length < 2) {
      i = seats.push(token) - 1;
      await this.ctx.storage.put("seats", seats);
    }
    const [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ color: i === 0 ? 1 : i === 1 ? -1 : 0 });
    await this.broadcast();
    return new Response(null, { status: 101, webSocket: client });
  }
  async state() { return (await this.ctx.storage.get("state")) || fresh(); }
  async broadcast(except) {
    const state = await this.state(), online = this.online(except);
    for (const w of this.ctx.getWebSockets()) {
      if (w === except) continue;
      w.send(JSON.stringify({ state, online, you: w.deserializeAttachment().color }));
    }
  }
  async webSocketMessage(ws, raw) {
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    const { color } = ws.deserializeAttachment();
    if (!color) return;
    let s = await this.state();
    if (msg.type === "move" && s.turn === color && this.online() === 2) {
      if (!apply(s, msg.f, msg.t)) return;
    } else if (msg.type === "again" && s.winner) s = fresh();
    else return;
    await this.ctx.storage.put("state", s);
    await this.broadcast();
  }
  async webSocketClose(ws) { await this.broadcast(ws); }
}
