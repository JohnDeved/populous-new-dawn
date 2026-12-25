#include "../original.h"

// 004da170
/* End Invisibility with its sound: fight, attack on a building, Firewarrior shot, sabotage, or the
   first listener of a sermon */

uint32_t lose_invisibility(T_object *object)

{
  if ((object->flags4 & 0x1000) != 0) {
    play_sound(object,0x35,0);
    object->flags4 = object->flags4 & 0xffffefff;
    if ((game_state.tribes[player_tribe].flags & 8) != 0) {
      object->render_flags = object->render_flags & 0xbfff;
      return;
    }
    if (object->tribe == player_tribe) {
      object->render_flags = object->render_flags & 0xbfff;
      return;
    }
    object->render_flags = object->render_flags & 0xffef;
  }
  return;
}
