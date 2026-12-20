/*:
 * @plugindesc Moves Skill Type ID 13 to the bottom of the actor command list.
 * @author ChatGPT
 */

(function() {

"use strict";

const TARGET_STYPE_ID = 13;

// Alias original method
const _Window_ActorCommand_makeCommandList =
    Window_ActorCommand.prototype.makeCommandList;

Window_ActorCommand.prototype.makeCommandList = function() {
    _Window_ActorCommand_makeCommandList.call(this);

    if (!this._actor) return;

    // Separate commands
    const normalCommands = [];
    const targetCommands = [];

    for (let i = 0; i < this._list.length; i++) {
        const cmd = this._list[i];

        // Skill commands have symbol "skill" and ext = stypeId
        if (cmd.symbol === "skill" && cmd.ext === TARGET_STYPE_ID) {
            targetCommands.push(cmd);
        } else {
            normalCommands.push(cmd);
        }
    }

    // Rebuild list: everything first, then target skill type
    this._list = normalCommands.concat(targetCommands);
};

})();