/*:
 * @plugindesc Reduces MP costs by 1 for battlers affected by State 139. Actors 1, 2, and 3 and Enemy 50 cannot acquire State 139. Other party members get it while Actor 3 has Weapon 46 equipped.
 * @author Andrew
 *
 * @help
 * State 139 MP Cost Reduction
 *
 * Effects:
 * - Battlers affected by State 139 pay 1 less MP
 *   for all skills.
 * - MP costs cannot fall below 0.
 * - Actors 1, 2, and 3 cannot acquire State 139.
 * - Enemy 50 cannot acquire State 139.
 * - While Actor 3 has Weapon 46 equipped, all party members
 *   other than Actors 1, 2, and 3 are treated as affected by
 *   State 139. This is automatic and ends as soon as the
 *   weapon is unequipped.
 *
 * Compatibility:
 * - RPG Maker MV
 * - YEP_SkillCore
 *
 * Place below YEP_SkillCore and other plugins
 * that modify skill MP costs or state application.
 */

(function() {

    'use strict';

    var STATE_ID = 139;
    var MP_REDUCTION = 1;
    var WEAPON_ID = 46;
    var WEAPON_OWNER_ACTOR_ID = 3;
    var IMMUNE_ENEMY_ID = 50;

    // --------------------------------------------------
    // Helper: is the weapon-granted State 139 active for this battler?
    // --------------------------------------------------

    Game_BattlerBase.prototype.isWhipAuraActive = function() {
        if (!this.isActor()) return false;
        var id = this.actorId();
        if (id >= 1 && id <= 3) return false;
        if (!$gameParty || !$gameParty.members().contains(this)) return false;
        var owner = $gameActors.actor(WEAPON_OWNER_ACTOR_ID);
        if (!owner) return false;
        return owner.weapons().some(function(weapon) {
            return weapon && weapon.id === WEAPON_ID;
        });
    };

    // --------------------------------------------------
    // Treat State 139 as applied while the aura is active
    // --------------------------------------------------

    var _Game_BattlerBase_states =
        Game_BattlerBase.prototype.states;

    Game_BattlerBase.prototype.states = function() {
        var states = _Game_BattlerBase_states.call(this);
        if (this.isWhipAuraActive() && !this._states.contains(STATE_ID)) {
            states.push($dataStates[STATE_ID]);
        }
        return states;
    };

    var _Game_BattlerBase_isStateAffected =
        Game_BattlerBase.prototype.isStateAffected;

    Game_BattlerBase.prototype.isStateAffected = function(stateId) {
        if (stateId === STATE_ID && this.isWhipAuraActive()) {
            return true;
        }
        return _Game_BattlerBase_isStateAffected.call(this, stateId);
    };

    // --------------------------------------------------
    // Prevent Actors 1, 2, 3 and Enemy 50 from acquiring State 139
    // --------------------------------------------------

    var _Game_BattlerBase_addState =
        Game_BattlerBase.prototype.addState;

    Game_BattlerBase.prototype.addState = function(stateId) {

        if (stateId === STATE_ID) {
            if (
                this.isActor() &&
                this.actorId() >= 1 &&
                this.actorId()