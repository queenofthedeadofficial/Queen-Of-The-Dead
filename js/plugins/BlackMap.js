
/*:
 * @plugindesc Blacks out the map while keeping balloon icons visible.
 * @author Andrew
 *
 * Plugin Commands:
 *   BLACKMAP ON
 *   BLACKMAP OFF
 *
 * Script Calls:
 *   $gameSystem.setBlackMap(true);
 *   $gameSystem.setBlackMap(false);
 *
 * @help
 * Displays a completely black overlay over the map.
 * Character sprites, tiles, and scenery are hidden.
 * Balloon icons remain visible above the black overlay.
 *
 * Message windows and other map UI remain unaffected.
 */

(function() {

    // --------------------------------------------------
    // Game System
    // --------------------------------------------------

    var _Game_System_initialize =
        Game_System.prototype.initialize;

    Game_System.prototype.initialize = function() {
        _Game_System_initialize.call(this);
        this._blackMapEnabled = false;
    };

    Game_System.prototype.setBlackMap = function(enabled) {
        this._blackMapEnabled = !!enabled;
    };

    Game_System.prototype.isBlackMapEnabled = function() {
        return !!this._blackMapEnabled;
    };

    // --------------------------------------------------
    // Plugin Commands
    // --------------------------------------------------

    var _Game_Interpreter_pluginCommand =
        Game_Interpreter.prototype.pluginCommand;

    Game_Interpreter.prototype.pluginCommand = function(
        command, args
    ) {
        _Game_Interpreter_pluginCommand.call(
            this, command, args
        );

        if (command.toUpperCase() === "BLACKMAP") {
            var setting = String(args[0] || "").toUpperCase();

            if (setting === "ON") {
                $gameSystem.setBlackMap(true);
            }

            if (setting === "OFF") {
                $gameSystem.setBlackMap(false);
            }
        }
    };

    // --------------------------------------------------
    // Map Overlay
    // --------------------------------------------------

    var _Spriteset_Map_createCharacters =
        Spriteset_Map.prototype.createCharacters;

    Spriteset_Map.prototype.createCharacters = function() {
        _Spriteset_Map_createCharacters.call(this);

        this.createBlackMapOverlay();
    };

    Spriteset_Map.prototype.createBlackMapOverlay = function() {
        this._blackMapSprite = new Sprite();

        this._blackMapSprite.bitmap =
            new Bitmap(Graphics.width, Graphics.height);

        this._blackMapSprite.bitmap.fillAll("#000000");

        // Characters normally render below this layer.
        // Balloon icons render above it at z = 7.
        this._blackMapSprite.z = 6.5;

        this._blackMapSprite.visible =
            $gameSystem.isBlackMapEnabled();

        this._tilemap.addChild(this._blackMapSprite);
    };

    // --------------------------------------------------
    // Update Visibility
    // --------------------------------------------------

    var _Spriteset_Map_update =
        Spriteset_Map.prototype.update;

    Spriteset_Map.prototype.update = function() {
        _Spriteset_Map_update.call(this);

        if (this._blackMapSprite) {
            this._blackMapSprite.visible =
                $gameSystem.isBlackMapEnabled();
        }
    };

})();
