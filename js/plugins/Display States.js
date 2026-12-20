/*:
 * @plugindesc Displays battler state names and cycles them every 60 frames.
 * Compatible with YEP Battle Status Window.
 */

(function() {

"use strict";

const CYCLE_FRAMES = 60;
const STATE_FONT_SIZE = 18;
const Y_OFFSET = 6; // move text downward

function getAlphabeticalStates(battler) {
    if (!battler) return [];
    return battler.states().slice().sort(function(a, b) {
        return a.name.localeCompare(b.name);
    });
}

const _update = Window_BattleStatus.prototype.update;
Window_BattleStatus.prototype.update = function() {

    _update.call(this);

    if (!this._stateIndex) this._stateIndex = [];
    if (!this._stateCycleFrame) this._stateCycleFrame = 0;

    if (!$gameParty) return;

    const members = $gameParty.members();
    if (!members) return;

    this._stateCycleFrame++;

    if (this._stateCycleFrame >= CYCLE_FRAMES) {

        this._stateCycleFrame = 0;

        for (let i = 0; i < members.length; i++) {

            const battler = members[i];
            if (!battler) continue;

            const states = getAlphabeticalStates(battler);

            if (this._stateIndex[i] === undefined)
                this._stateIndex[i] = 0;

            if (states.length > 0) {

                this._stateIndex[i]++;

                if (this._stateIndex[i] >= states.length)
                    this._stateIndex[i] = 0;

            } else {

                this._stateIndex[i] = 0;

            }
        }
    }

    this.refresh();
};


const _drawItem = Window_BattleStatus.prototype.drawItem;
Window_BattleStatus.prototype.drawItem = function(index) {

    if (!this._stateIndex) this._stateIndex = [];

    _drawItem.call(this, index);

    if (!$gameParty) return;

    const members = $gameParty.members();
    if (!members || !members[index]) return;

    const actor = members[index];
    const states = getAlphabeticalStates(actor);

    if (!states.length) return;

    if (this._stateIndex[index] === undefined)
        this._stateIndex[index] = 0;

    const state = states[this._stateIndex[index]];
    if (!state) return;

    const rect = this.itemRect(index);

    const x = rect.x;
    const y = rect.y + this.lineHeight() * 2 + Y_OFFSET;

    this.resetFontSettings();
    this.contents.fontSize = STATE_FONT_SIZE;

    this.drawText(state.name, x, y, rect.width, "center");

};

})();