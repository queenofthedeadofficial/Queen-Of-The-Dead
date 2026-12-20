/*:
 * @plugindesc True Slot-Based Party System (YEP + Instant Cast + Summon Safe)
 */

(function() {
  "use strict";

  const MAX_SLOTS = 4;

  // ================================
  // INIT SLOTS
  // ================================
  Game_Party.prototype.initBattleSlots = function() {
    this._battleSlots = [];
    const members = this.members();

    for (let i = 0; i < MAX_SLOTS; i++) {
      this._battleSlots[i] = members[i] ? members[i].actorId() : null;
    }
  };

  Game_Party.prototype.getSlotActor = function(index) {
    if (!this._battleSlots) this.initBattleSlots();
    const id = this._battleSlots[index];
    return id ? $gameActors.actor(id) : null;
  };

  // ================================
  // SWAP
  // ================================
  Game_Party.prototype.swapBattleSlots = function(i, j) {
    if (!this._battleSlots) this.initBattleSlots();
    if (i === j) return;

    const temp = this._battleSlots[i];
    this._battleSlots[i] = this._battleSlots[j];
    this._battleSlots[j] = temp;

    this.syncSlotsToActors();
  };

  // ================================
  // SYNC → ENGINE ORDER
  // ================================
  Game_Party.prototype.syncSlotsToActors = function() {
    const newOrder = [];

    for (let i = 0; i < this._battleSlots.length; i++) {
      const id = this._battleSlots[i];
      if (id) newOrder.push(id);
    }

    const rest = this._actors.filter(id => !newOrder.includes(id));
    this._actors = newOrder.concat(rest);
  };

  // ================================
  // battleMembers OVERRIDE
  // ================================
  Game_Party.prototype.battleMembers = function() {
    if (!this._battleSlots) this.initBattleSlots();

    return this._battleSlots
      .map(id => id ? $gameActors.actor(id) : null)
      .filter(actor => actor && actor.isAppeared());
  };

  // ================================
  // 🔥 ADD ACTOR SYNC (SUMMON SAFE)
  // ================================
  const _addActor = Game_Party.prototype.addActor;
  Game_Party.prototype.addActor = function(actorId) {
    _addActor.call(this, actorId);

    if (!this._battleSlots) this.initBattleSlots();

    // Place in first empty slot
    for (let i = 0; i < this._battleSlots.length; i++) {
      if (!this._battleSlots[i]) {
        this._battleSlots[i] = actorId;
        break;
      }
    }

    this.syncSlotsToActors();
  };

  // ================================
  // 🔥 REMOVE ACTOR SYNC (CRITICAL FIX)
  // ================================
  const _removeActor = Game_Party.prototype.removeActor;
  Game_Party.prototype.removeActor = function(actorId) {
    _removeActor.call(this, actorId);

    if (this._battleSlots) {
      for (let i = 0; i < this._battleSlots.length; i++) {
        if (this._battleSlots[i] === actorId) {
          this._battleSlots[i] = null;
        }
      }
    }

    this.syncSlotsToActors();
  };

  // ================================
  // OPTIONAL: REMOVE ON DEATH (if desired)
  // ================================
  /*
  const _die = Game_Actor.prototype.die;
  Game_Actor.prototype.die = function() {
    _die.call(this);

    const party = $gameParty;
    if (party._battleSlots) {
      for (let i = 0; i < party._battleSlots.length; i++) {
        if (party._battleSlots[i] === this.actorId()) {
          party._battleSlots[i] = null;
        }
      }
    }

    party.syncSlotsToActors();
  };
  */

  // ================================
  // GLOBAL SWAP FUNCTION
  // ================================
  window.swapPartyMembers = function(user, target) {
    if (!user || !target) return;

    const party = $gameParty;
    if (!party._battleSlots) party.initBattleSlots();

    const i = party._battleSlots.indexOf(user.actorId());
    const j = party._battleSlots.indexOf(target.actorId());

    if (i < 0 || j < 0 || i === j) return;

    party.swapBattleSlots(i, j);

    const scene = SceneManager._scene;

    if (scene && scene instanceof Scene_Battle) {

      $gameParty.members().forEach(a => a.refresh());

      if (scene._statusWindow) scene._statusWindow.refresh();
      if (scene._actorCommandWindow) scene._actorCommandWindow.refresh();
      if (scene._skillWindow) scene._skillWindow.refresh();
      if (scene._actorWindow) scene._actorWindow.refresh();
      if (scene._enemyWindow) scene._enemyWindow.refresh();

      // 🔥 Visual sync fix (damage popups)
      if (scene._spriteset && scene._spriteset._actorSprites) {
        const sprites = scene._spriteset._actorSprites;
        const members = $gameParty.battleMembers();

        for (let k = 0; k < sprites.length; k++) {
          if (sprites[k]) {
            sprites[k].setBattler(members[k]);
          }
        }
      }

      // Instant Cast safe
      if (BattleManager._action) {
        BattleManager._targets = [];
      }
    }
  };

  // ================================
  // INIT ON GAME START
  // ================================
  const _setupStartingMembers = Game_Party.prototype.setupStartingMembers;
  Game_Party.prototype.setupStartingMembers = function() {
    _setupStartingMembers.call(this);
    this.initBattleSlots();
  };

})();