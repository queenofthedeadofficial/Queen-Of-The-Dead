//=============================================================================
// Andrew_DestinationMarker.js
//=============================================================================

var Imported = Imported || {};
Imported.Andrew_DestinationMarker = true;
var Andrew = Andrew || {};
Andrew.DestinationMarker = Andrew.DestinationMarker || {};
Andrew.DestinationMarker.version = 1.04;

/*:
 * @plugindesc v1.04 Replaces the blinking click-to-move square with an action
 * or no-action picture above the tile the player is pathed to. Load below YEP plugins.
 * @author Andrew
 *
 * @param Flash Frames
 * @type number
 * @min 1
 * @desc How long the marker shows for a click that doesn't move the player.
 * 60 = one second.
 * @default 30
 *
 * @help
 * Uses img/pictures/CursorActionButton and CursorNoActionButton.
 *
 * CursorActionButton: the CLICKED tile has an event whose current page has the
 * Action Button trigger. An event sitting on a clear last page (no image and
 * no commands, comments ignored) does not count.
 *
 * The picture is chosen by the clicked tile, but placed above the tile where
 * the path will end (next to a solid event, for example).
 *
 * Clicking an NPC (an Action Button event with a character image) follows it
 * as it moves, until you reach it, click elsewhere, press a direction or
 * leave the map screen.
 *
 * The marker disappears when the player reaches that tile, another tile is
 * clicked, an event starts, or pathing stops. A click that doesn't move the
 * player shows it for Flash Frames instead.
 */

(function() {

    var src = document.currentScript.src;
    var filename = decodeURIComponent(src.split('/').pop()).replace(/\.js$/i, '');
    var params = PluginManager.parameters(filename);

    var flashFrames = Number(params['Flash Frames'] || 30);

    // Walk a copy of the player along the game's own pathfinding to find the
    // tile it will stop on
    function pathEnd(goalX, goalY) {
        var walker = Object.create($gamePlayer);
        var visited = {};
        for (var step = 0; step < 200; step++) {
            var key = walker.x + ',' + walker.y;
            if (visited[key] || walker.pos(goalX, goalY)) break;
            visited[key] = true;
            var d = walker.findDirectionTo(goalX, goalY);
            if (d <= 0 || !walker.canPass(walker.x, walker.y, d)) break;
            var nextX = $gameMap.roundXWithDirection(walker.x, d);
            var nextY = $gameMap.roundYWithDirection(walker.y, d);
            walker._x = nextX;
            walker._y = nextY;
        }
        return { x: walker.x, y: walker.y };
    }

    // Catch the click here: the destination can be cleared, or the event can
    // change page, before the marker sprite updates
    var _setDestination = Game_Temp.prototype.setDestination;
    Game_Temp.prototype.setDestination = function(x, y) {
        _setDestination.apply(this, arguments);
        var follow = this._andrewFollow;
        // Dragging the held button to another tile ends the follow
        if (follow && (x !== follow.clickX || y !== follow.clickY)) {
            this._andrewFollow = null;
        }
        if (TouchInput.isTriggered()) {
            var npc = $gameMap.eventsXy(x, y).filter(function(event) {
                return isActionEvent(event) && !!event.characterName();
            })[0];
            this._andrewFollow = npc ?
                { id: npc.eventId(), clickX: x, clickY: y } : null;
            this._andrewClick = {
                x: x,
                y: y,
                end: pathEnd(x, y),
                action: $gameMap.eventsXy(x, y).some(isActionEvent),
                playerX: $gamePlayer.x,
                playerY: $gamePlayer.y
            };
        }
    };

    // Keep the destination on the followed NPC
    function followNpc(player) {
        var follow = $gameTemp._andrewFollow;
        if (!follow) return;
        var event = $gameMap.event(follow.id);
        if (!event || !isActionEvent(event) || event.isStarting() ||
                $gameMap.isEventRunning()) {
            $gameTemp._andrewFollow = null;
            $gameTemp.clearDestination();
        } else if (Input.dir4 > 0 || player.isInVehicle()) {
            $gameTemp._andrewFollow = null;
        } else {
            // Set directly, so this is not treated as a new click
            $gameTemp._destinationX = event.x;
            $gameTemp._destinationY = event.y;
        }
    }

    var _playerUpdate = Game_Player.prototype.update;
    Game_Player.prototype.update = function(sceneActive) {
        followNpc(this);
        _playerUpdate.apply(this, arguments);
        // The game drops the destination when a step is blocked; restore it
        followNpc(this);
    };

    var _mapStop = Scene_Map.prototype.stop;
    Scene_Map.prototype.stop = function() {
        $gameTemp._andrewFollow = null;
        _mapStop.apply(this, arguments);
    };

    function isClearPage(page) {
        var noImage = !page.image.characterName && !page.image.tileId;
        return noImage && page.list.every(function(command) {
            return [0, 108, 408].indexOf(command.code) >= 0;
        });
    }

    function isActionEvent(event) {
        if (event._erased || !event.page() || event._trigger !== 0) return false;
        var pages = event.event().pages;
        var last = pages.length - 1;
        return event._pageIndex !== last || !isClearPage(pages[last]);
    }

    Sprite_Destination.prototype.initialize = function() {
        Sprite.prototype.initialize.call(this);
        this._actionBitmap = ImageManager.loadPicture('CursorActionButton');
        this._noActionBitmap = ImageManager.loadPicture('CursorNoActionButton');
        this._markX = null;
        this._markY = null;
        this._destX = null;
        this._destY = null;
        this.anchor.x = 0.5;
        this.anchor.y = 1;
        this.z = 9;
        this.visible = false;
    };

    Sprite_Destination.prototype.update = function() {
        Sprite.prototype.update.call(this);
        var click = $gameTemp._andrewClick;
        if (click) {
            $gameTemp._andrewClick = null;
            this._flash = click;
            this._flashTimer = flashFrames;
            this.showMarker(click.x, click.y, click.end, click.action);
        }
        // Once the player moves, the normal rules take over
        var flash = this._flash;
        if (flash && ($gamePlayer.x !== flash.playerX ||
                $gamePlayer.y !== flash.playerY)) {
            this._flash = flash = null;
        }
        if (flash) {
            if (this._flashTimer-- > 0) {
                this.updatePosition();
                return;
            }
            this._flash = null;
            // Still waiting on the same tile without moving: stay hidden
            this._hiddenX = flash.x;
            this._hiddenY = flash.y;
        }

        var x = $gameTemp.destinationX();
        var y = $gameTemp.destinationY();
        if ($gameTemp.isDestinationValid() &&
                (x !== this._destX || y !== this._destY)) {
            this.showMarker(x, y, pathEnd(x, y),
                $gameMap.eventsXy(x, y).some(isActionEvent));
        }
        var arrived = !$gamePlayer.isMoving() &&
            $gamePlayer.pos(this._markX, this._markY);
        var expired = x === this._hiddenX && y === this._hiddenY &&
            !$gamePlayer.isMoving();
        if (!$gameTemp.isDestinationValid() || arrived || expired ||
                $gameMap.isEventRunning()) {
            this.visible = false;
            this._destX = this._destY = null;
            return;
        }
        this._hiddenX = this._hiddenY = null;
        this.updatePosition();
        this.visible = true;
    };

    Sprite_Destination.prototype.showMarker = function(x, y, end, action) {
        this._destX = x;
        this._destY = y;
        this._markX = end.x;
        this._markY = end.y;
        this.bitmap = action ? this._actionBitmap : this._noActionBitmap;
        this.updatePosition();
        this.visible = true;
    };

    // Bottom centre of the picture sits on the bottom of the tile above
    Sprite_Destination.prototype.updatePosition = function() {
        var tileWidth = $gameMap.tileWidth();
        var tileHeight = $gameMap.tileHeight();
        this.x = Math.round(($gameMap.adjustX(this._markX) + 0.5) * tileWidth);
        this.y = Math.round($gameMap.adjustY(this._markY) * tileHeight);
    };

})();