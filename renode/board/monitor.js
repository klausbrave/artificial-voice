// The upstream UI owns the emulation session. This second connection only
// selects the board and reads the textual results of its bounded Monitor calls.
export class BoardMonitor {
  constructor(port, config) {
    this.port = port;
    this.config = config;
    this.pending = new Map();
    this.next = 0;
  }
  async open() {
    const socket = new WebSocket("ws://127.0.0.1:" + this.port + "/proxy");
    this.socket = socket;
    socket.binaryType = "arraybuffer";
    socket.onmessage = ({ data }) => {
      const msg = JSON.parse(
        typeof data === "string" ? data : new TextDecoder().decode(data),
      );
      const task = this.pending.get(msg.id);
      if (!task) return;
      clearTimeout(task.timer);
      this.pending.delete(msg.id);
      if (msg.status === "success") task.resolve(msg.data);
      else task.reject(new Error(msg.error || "Renode command failed"));
    };
    socket.onclose = () => {
      for (const task of this.pending.values()) {
        clearTimeout(task.timer);
        task.reject(new Error("The Renode connection closed."));
      }
      this.pending.clear();
    };
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        socket.close();
        reject(new Error("Renode did not accept the connection."));
      }, 8000);
      socket.onopen = () => {
        clearTimeout(timer);
        resolve();
      };
      socket.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Cannot connect to the local Renode process."));
      };
    });
    const boot = async () => {
      const machines = await this.request("exec-renode", {
        command: "machines",
      });
      const machine = '"Speak-and-Spell-1978"';
      const select = "mach set " + machine;
      await this.commands([
        machines.includes("Speak-and-Spell-1978")
          ? select
          : "mach create " + machine,
      ]);
      const [tree] = await this.commands(["peripherals"]);
      if (!tree.includes("frontPanel")) {
        const attach =
          "machine LoadPlatformDescription @" + this.config.platform;
        try {
          await this.commands([attach]);
        } catch (e) {
          if (!/type|resolve|not found/i.test(e.message)) throw e;
          await this.commands(["include @" + this.config.source]);
          await this.commands([attach]);
        }
        await this.commands(["include @" + this.config.configure]);
      } else {
        const [capacity] = await this.commands(["vsm CapacityBytes"]);
        if (!/\b32768\b|0x0*8000\b/i.test(capacity))
          await this.commands(["include @" + this.config.configure]);
      }
    };
    if (navigator.locks)
      await navigator.locks.request("speak-spell-renode-boot", boot);
    else await boot();
    return this.inspect();
  }
  request(action, payload) {
    return new Promise((resolve, reject) => {
      if (this.socket.readyState !== WebSocket.OPEN)
        return reject(new Error("Renode is disconnected."));
      const id = ++this.next;
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error("Renode timed out."));
      }, 18000);
      this.pending.set(id, { resolve, reject, timer });
      this.socket.send(
        JSON.stringify({ version: "1.7.0", id, action, payload }),
      );
    });
  }
  async commands(commands) {
    const lines = await this.request("exec-monitor", { commands });
    for (const line of lines) {
      if (
        /Could not execute command|There was an error|Error E[0-9]+|Compilation failed/i.test(
          line,
        )
      )
        throw new Error(line.trim().slice(-600));
    }
    return lines;
  }
  async inspect(commands = [], first = 0) {
    const result = await this.commands([
      'mach set "Speak-and-Spell-1978"',
      ...commands,
      "frontPanel SnapshotJson " + first,
    ]);
    const line = result
      .at(-1)
      .split(/[\r\n]+/)
      .find((row) => row.trimStart().startsWith("{"));
    if (!line)
      throw new Error("The board did not return a peripheral snapshot.");
    return JSON.parse(line);
  }
  close() {
    this.socket?.close();
  }
}
