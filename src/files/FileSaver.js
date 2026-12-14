// Sends each file's saves one at a time, with the version they were based on.
// When someone else saved in between, the server refuses (409): the changes are then held here until the student decides.
export default class FileSaver {
  #files = new Map(); // file id -> { version, waiting, job, held, unsure }
  #send;
  #load;
  #onConflict;

  // send(wid, fid, content, version) and load(wid, fid) return the file; onConflict(wid, fid, details) is called once per conflict
  constructor({ send, load, onConflict }) {
    this.#send = send;
    this.#load = load;
    this.#onConflict = onConflict;
  }

  #file(fid) {
    if (!this.#files.has(fid)) this.#files.set(fid, {});
    return this.#files.get(fid);
  }

  // the newest version was loaded, so start from there
  opened(fid, version) {
    this.#files.set(fid, { version });
  }

  save(wid, fid, content) {
    const file = this.#file(fid);
    file.waiting = { content }; // only the newest content matters
    if (file.held) return Promise.resolve();
    file.job ??= this.#run(wid, fid, file);
    return file.job;
  }

  async #run(wid, fid, file) {
    try {
      while (file.waiting) {
        const { content } = file.waiting;
        file.waiting = null;
        try {
          file.version = (await this.#send(wid, fid, content, file.version)).version;
          file.unsure = null;
        } catch (e) {
          if (e.status !== 409) {
            // the connection may have dropped after the server saved it
            file.unsure = { content };
            throw e;
          }
          file.waiting ??= { content };
          if (await this.#wasMine(wid, fid, file)) continue;
          file.held = true;
          this.#onConflict(wid, fid, e.data);
          return;
        }
      }
    } finally {
      file.job = null;
    }
  }

  // true when the "newer version" is our own save whose answer never arrived
  async #wasMine(wid, fid, file) {
    if (!file.unsure) return false;
    const now = await this.#load(wid, fid);
    const mine = now.content === file.unsure.content;
    if (mine) file.version = now.version;
    file.unsure = null;
    return mine;
  }

  // resolves when no save is on its way
  async settled(fid) {
    await this.#file(fid).job?.catch(() => {});
  }

  // the version this browser has
  versionOf(fid) {
    return this.#file(fid).version;
  }

  // true while the student still has to decide
  isHeld(fid) {
    const { held, discarded } = this.#file(fid);
    return !!held && !discarded;
  }

  heldContent(fid) {
    return this.#file(fid).waiting?.content;
  }

  // drop the held changes; nothing is sent again until the file is opened with the newer version
  discard(fid) {
    this.#file(fid).discarded = true;
  }

  // save the held changes over the newer version
  async replace(wid, fid, newerVersion) {
    const file = this.#file(fid);
    const { content } = file.waiting;
    file.version = newerVersion;
    file.held = false;
    try {
      await this.save(wid, fid, content);
    } catch (e) {
      file.held = true; // still undecided, so it can be tried again
      file.waiting ??= { content };
      throw e;
    }
  }

  // true when the server has a version this browser hasn't seen
  isBehind(fid, serverVersion) {
    const { version, job, held } = this.#file(fid);
    return !job && !held && version !== undefined && serverVersion > version;
  }
}
