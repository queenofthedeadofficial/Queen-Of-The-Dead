//=============================================================================
// Andrew_SlotRegenState.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_SlotRegenState = true;

var Andrew = Andrew || {};
Andrew.SlotRegenState = Andrew.SlotRegenState || {};

/*:
 * @plugindesc v3.00 Skill 162 applies state 67 to party SLOTS (not actors),
 * with no limit on how many slots can be active at once.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Overview
 * ============================================================================
 *
 * Skill 162 targets a party slot (0-3, or more if your party is larger).
 * This plugin remembers every slot that has been targeted and keeps state 67
 * attached to whichever actor currently occupies each of those slots,
 * including after in-battle party swaps.
 *
 * v3.00 changes (vs v2.00):
 * - NO MAXIMUM. Any number of slots can be tracked at the same time (one
 *   circle per slot, as many slots as your party has).
 * - Recasting skill 162 on a slot that is already tracked refreshes that
 *   actor's state 67 duration.
 * - When state 67 expires or is dispelled, that slot stops being tracked.
 *   (v2.00 kept tracking it and silently re-applied the state on the next
 *   party swap.) Death does NOT stop tracking, same as before.
 * - If the skill's scope hits several actors, every actor hit gets tracked.
 * - Old saves are migrated automatically (the single _slotRegenSlot value
 *   becomes one entry in the new list).
 *
 * Tracking is stored on $gameParty as _slotRegenSlots (an array of slot
 * numbers), so it saves/loads normally with the rest of party data.
 *
 * Game variable 218 stays in sync for state 67's <Help Description>
 * (\V[218]), 1-indexed:
 *   - nothing tracked : 0
 *   - one slot        : the slot number, e.g. 3
 *   - several slots   : text such as "1, 3"
 *
 * Script calls:
 *   $gameParty.setSlotRegenSlot(slotIndex)    // add a slot (0-indexed)
 *   $gameParty.clearSlotRegenSlot(slotIndex)  // stop tracking one slot
 *   $gameParty.clearSlotRegenSlot()           // stop tracking all slots
 *
 * ----------------------------------------------------------------------------
 * Hooks (unchanged from v2.00 unless noted)
 * ----------------------------------------------------------------------------
 * - BattleManager.startAction: captures the target slot(s) just before the
 *   action runs (Game_Action.prototype.apply is unreliable with YEP action
 *   sequences).
 * - Game_Party.prototype.swapOrder: the single choke point for reordering.
 * - Game_Battler.prototype.removeState (new): notices state 67 ending.
 * - BattleManager.endBattle: clears everything.
 * ============================================================================
 */

Andrew.SlotRegenState.SkillId = 162;
Andrew.SlotRegenState.StateId = 67;
Andrew.SlotRegenState.DisplayVariableId = 218; // slot number(s), 1-indexed, for \V[218]
Andrew.SlotRegenState._refreshing = false;

//-----------------------------------------------------------------------------
// Game_Party
//-----------------------------------------------------------------------------

Andrew.SlotRegenState.Game_Party_initialize = Game_Party.prototype.initialize;
Game_Party.prototype.initialize = function() {
  Andrew.SlotRegenState.Game_Party_initialize.call(this);
  this._slotRegenSlots = [];
};

// Always returns the live array. Lazily creates it and migrates old saves
// that only have the v2.00 single-slot value.
Game_Party.prototype.slotRegenSlots = function() {
  if (!this._slotRegenSlots) {
    this._slotRegenSlots = [];
    if (this._slotRegenSlot !== undefined && this._slotRegenSlot >= 0) {
      this._slotRegenSlots.push(this._slotRegenSlot);
    }
    this._slotRegenSlot = -1;
  }
  return this._slotRegenSlots;
};

// Adds a slot to the tracked set (no maximum) and syncs state 67. If the
// slot was already tracked, its occupant's state 67 duration is refreshed.
Game_Party.prototype.setSlotRegenSlot = function(slot) {
  var slots = this.slotRegenSlots();
  var already = slots.indexOf(slot) >= 0;
  if (!already) {
    slots.push(slot);
    slots.sort(function(a, b) { return a - b; });
  }
  this.refreshSlotRegenState();
  if (already) {
    var stateId = Andrew.SlotRegenState.StateId;
    var actor = this.battleMembers()[slot];
    if (actor && actor.isStateAffected(stateId)) {
      actor.resetStateCounts(stateId);
    }
  }
};

// Stops tracking one slot, or every slot when called with no argument, and
// strips state 67 from anyone who should no longer have it.
Game_Party.prototype.clearSlotRegenSlot = function(slot) {
  var slots = this.slotRegenSlots();
  if (slot === undefined || slot === null) {
    slots.length = 0;
  } else {
    var i = slots.indexOf(slot);
    if (i >= 0) slots.splice(i, 1);
  }
  this.refreshSlotRegenState();
};

// Stops tracking whichever slot this actor currently occupies (used when
// state 67 ends on them). Does not touch anyone else's state.
Game_Party.prototype.forgetSlotRegenActor = function(actor) {
  var slot = this.battleMembers().indexOf(actor);
  if (slot < 0) return;
  var slots = this.slotRegenSlots();
  var i = slots.indexOf(slot);
  if (i >= 0) {
    slots.splice(i, 1);
    this.syncSlotRegenVariable();
  }
};

Game_Party.prototype.syncSlotRegenVariable = function() {
  var slots = this.slotRegenSlots();
  var value;
  if (slots.length === 0) {
    value = 0;
  } else if (slots.length === 1) {
    value = slots[0] + 1;
  } else {
    value = slots.map(function(s) { return s + 1; }).join(', ');
  }
  $gameVariables.setValue(Andrew.SlotRegenState.DisplayVariableId, value);
};

// Single source of truth: exactly the actors in the tracked slots should
// have state 67. Safe to call any time, idempotent if nothing changed.
Game_Party.prototype.refreshSlotRegenState = function() {
  var stateId = Andrew.SlotRegenState.StateId;
  var members = this.battleMembers();
  var slotActors = this.slotRegenSlots().map(function(slot) {
    return members[slot];
  }).filter(function(actor) { return !!actor; });

  this.syncSlotRegenVariable();

  // Guard so our own removeState calls below aren't mistaken for expiry.
  Andrew.SlotRegenState._refreshing = true;
  try {
    this.members().forEach(function(actor) {
      if (!actor) return;
      var shouldHave = slotActors.indexOf(actor) >= 0;
      var has = actor.isStateAffected(stateId);
      if (shouldHave && !has) {
        actor.addState(stateId);
      } else if (!shouldHave && has) {
        actor.removeState(stateId);
      }
    });
  } finally {
    Andrew.SlotRegenState._refreshing = false;
  }
};

//-----------------------------------------------------------------------------
// Game_Battler — state 67 ending (expiry, dispel) stops tracking that slot
//-----------------------------------------------------------------------------

Andrew.SlotRegenState.Game_Battler_removeState = Game_Battler.prototype.removeState;
Game_Battler.prototype.removeState = function(stateId) {
  var watch = (stateId === Andrew.SlotRegenState.StateId) &&
      this.isActor() && this.isStateAffected(stateId);
  Andrew.SlotRegenState.Game_Battler_removeState.call(this, stateId);
  if (watch && !this.isStateAffected(stateId) &&
      !Andrew.SlotRegenState._refreshing) {
    $gameParty.forgetSlotRegenActor(this);
  }
};

//-----------------------------------------------------------------------------
// BattleManager
//-----------------------------------------------------------------------------

// Capture the target slot(s) the moment the action is about to execute.
Andrew.SlotRegenState.BattleManager_startAction = BattleManager.startAction;
BattleManager.startAction = function() {
  Andrew.SlotRegenState.BattleManager_startAction.call(this);
  var action = this._action;
  if (!action || !action.isSkill() || !action.item()) return;
  if (action.item().id !== Andrew.SlotRegenState.SkillId) return;
  var targets = this._targets || [];
  targets.forEach(function(target) {
    if (!target || !target.isActor()) return;
    var slot = $gameParty.battleMembers().indexOf(target);
    if (slot < 0) return;
    $gameParty.setSlotRegenSlot(slot);
  });
};

// Clear tracking (and strip state 67) at the end of battle, win/lose/escape.
Andrew.SlotRegenState.BattleManager_endBattle = BattleManager.endBattle;
BattleManager.endBattle = function(result) {
  $gameParty.clearSlotRegenSlot();
  Andrew.SlotRegenState.BattleManager_endBattle.call(this, result);
};

//-----------------------------------------------------------------------------
// Game_Party — swap hook
//-----------------------------------------------------------------------------

// Re-sync state 67 to the (possibly new) occupants of the tracked slots
// whenever party order changes, in battle or via the formation menu.
Andrew.SlotRegenState.Game_Party_swapOrder = Game_Party.prototype.swapOrder;
Game_Party.prototype.swapOrder = function(index1, index2) {
  Andrew.SlotRegenState.Game_Party_swapOrder.call(this, index1, index2);
  this.refreshSlotRegenState();
};