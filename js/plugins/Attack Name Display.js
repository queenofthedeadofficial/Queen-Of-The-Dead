/*:
 * @plugindesc Shows selected action below each actor's name (144x36 black box) only in base battle command phase. Clears immediately on cancel/back. Uses Jersey10 font. YEP-safe. Anchors to status slots.
 */

(function() {
"use strict";

window._actorSelectedActions = {};

//-----------------------------------------------------------------------------
// Load custom font
//-----------------------------------------------------------------------------

Graphics.loadFont('Jersey10', 'fonts/Jersey10-Regular.ttf');

//-----------------------------------------------------------------------------
// Capture actions (skills/items)
//-----------------------------------------------------------------------------

const _Game_Action_setSkill = Game_Action.prototype.setSkill;
Game_Action.prototype.setSkill = function(skillId) {
    _Game_Action_setSkill.call(this, skillId);
    const subject = this.subject();
    if (subject && subject.isActor() && SceneManager._scene instanceof Scene_Battle) {
        const skill = $dataSkills[skillId];
        if (skill) window._actorSelectedActions[subject.actorId()] = skill.name;
    }
};

const _Game_Action_setItem = Game_Action.prototype.setItem;
Game_Action.prototype.setItem = function(itemId) {
    _Game_Action_setItem.call(this, itemId);
    const subject = this.subject();
    if (subject && subject.isActor() && SceneManager._scene instanceof Scene_Battle) {
        const item = $dataItems[itemId];
        if (item) window._actorSelectedActions[subject.actorId()] = item.name;
    }
};

//-----------------------------------------------------------------------------
// Clear actions
//-----------------------------------------------------------------------------

const _Window_ActorCommand_processCancel = Window_ActorCommand.prototype.processCancel;
Window_ActorCommand.prototype.processCancel = function() {
    if (this._actor) window._actorSelectedActions[this._actor.actorId()] = null;
    _Window_ActorCommand_processCancel.call(this);
};

const _BattleManager_startAction = BattleManager.startAction;
BattleManager.startAction = function() {
    const subject = this._subject;
    if (subject && subject.isActor()) window._actorSelectedActions[subject.actorId()] = null;
    _BattleManager_startAction.call(this);
};

const _BattleManager_endTurn = BattleManager.endTurn;
BattleManager.endTurn = function() {
    window._actorSelectedActions = {};
    _BattleManager_endTurn.call(this);
};

//-----------------------------------------------------------------------------
// Display layer
//-----------------------------------------------------------------------------

const _Scene_Battle_start = Scene_Battle.prototype.start;
Scene_Battle.prototype.start = function() {
    _Scene_Battle_start.call(this);
    this.createActionTextSprites();
};

Scene_Battle.prototype.createActionTextSprites = function() {
    this._actionTextSprites = [];
    const members = $gameParty.battleMembers();

    for (let i = 0; i < members.length; i++) {
        const sprite = new Sprite(new Bitmap(144, 36));

        sprite.bitmap.fontFace = 'Jersey10';
        sprite.bitmap.fontSize = 16;

        sprite.visible = false;
        this.addChild(sprite);
        this._actionTextSprites.push(sprite);
    }
};

const _Scene_Battle_update = Scene_Battle.prototype.update;
Scene_Battle.prototype.update = function() {
    _Scene_Battle_update.call(this);
    this.updateActionTextSprites();
};

Scene_Battle.prototype.updateActionTextSprites = function() {
    if (!this._actionTextSprites || !this._statusWindow) return;

    // Only show during base actor command input
const scene = SceneManager._scene;
if (
    !BattleManager.isInputting() || 
    !BattleManager.actor() || 
    !scene._actorCommandWindow || 
    !scene._actorCommandWindow.active
) {
    for (const sprite of this._actionTextSprites) sprite.visible = false;
    return;
}

    const members = $gameParty.battleMembers();
    const statusWindow = this._statusWindow;

    for (let i = 0; i < this._actionTextSprites.length; i++) {
        const sprite = this._actionTextSprites[i];
        const actor = members[i];

        if (!actor) {
            sprite.visible = false;
            continue;
        }

        const actionName = window._actorSelectedActions[actor.actorId()];
        if (!actionName) {
            sprite.visible = false;
            continue;
        }

        sprite.bitmap.clear();

        // Solid black background
        sprite.bitmap.fillRect(0, 0, 144, 36, 'rgba(0,0,0,0)');

        // Vertical centering
        const boxHeight = 36;
        const fontSize = sprite.bitmap.fontSize;
        const verticalOffset = Math.floor((boxHeight - fontSize) / 2);

        // Draw text centered
        sprite.bitmap.drawText(actionName, 0, verticalOffset, 144, fontSize, 'center');

        // Anchor directly to status slot
        const rect = statusWindow.itemRect(i);
        const RECT_SHIFT_X = 19; // optional fine-tune horizontal
        const RECT_SHIFT_Y = -110; // optional fine-tune vertical

        sprite.x = statusWindow.x + rect.x + RECT_SHIFT_X;
        sprite.y = statusWindow.y + rect.y + rect.height + RECT_SHIFT_Y;

        sprite.visible = true;
    }
};

})();