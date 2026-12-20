//=============================================================================
// Andrew_PlayerSpeedMemory.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_PlayerSpeedMemory = true;

//=============================================================================
 /*:
 * @plugindesc v1.00 Two plugin commands: remember the player's current move
 * speed, then later restore the player to that remembered speed.
 * @author Andrew
 *
 * @help
 * ============================================================================
 * Plugin Commands
 * ============================================================================
 *
 *   RememberPlayerSpeed
 *   - Stores the player's current movement speed (1-6).
 *     Running it again overwrites the previously stored value.
 *
 *   RestorePlayerSpeed
 *   - Sets the player's movement speed back to the value stored by the last
 *     RememberPlayerSpeed command.
 *   - If RememberPlayerSpeed has never been run, nothing happens.
 *
 * ============================================================================
 * Notes
 * ============================================================================
 *
 * - The remembered speed is stored in the save data ($gameSystem), so it
 *   survives saving and loading.
 * - Only the base move speed is stored. Dashing is not affected.
 * - No plugin parameters. Place anywhere in the plugin list.
 *
 * ============================================================================
 * Changelog
 * ============================================================================
 * Version 1.00:
 * - Finished plugin!
 */
//=============================================================================

(function() {

    var _Game_Interpreter_pluginCommand = Game_Interpreter.prototype.pluginCommand;
    Game_Interpreter.prototype.pluginCommand = function(command, args) {
        _Game_Interpreter_pluginCommand.call(this, command, args);
        var cmd = String(command).toLowerCase();
        if (cmd === 'rememberplayerspeed') {
            $gameSystem._andrewRememberedPlayerSpeed = $gamePlayer.moveSpeed();
        } else if (cmd === 'restoreplayerspeed') {
            var speed = $gameSystem._andrewRememberedPlayerSpeed;
            if (speed !== undefined && speed !== null) {
                $gamePlayer.setMoveSpeed(speed);
            }
        }
    };

})();