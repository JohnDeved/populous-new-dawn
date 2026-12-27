#include "../original.h"

// 00491a90
/* Command 1134: camera follows Blue's Shaman and turns steadily; speed 0 stops it */

void script_spin_around_shaman(T_tribe *param_1,T_tribe_spscr *param_2)

{
  ushort *puVar1;
  uint uVar2;
  T_object *poVar3;

  puVar1 = param_2->code_position;
  param_2->code_position = puVar1 + 1;
  uVar2 = script_read_value(param_1,param_2,&param_2->field_base[puVar1[1]].kind);
  param_2->code_position = param_2->code_position + 1;
  if ((PART(level_flags_1,3,1) & 1) == 0) {
    if (draw_mode == 2) {
      process_cmd(0x15,0,0);
    }
    if (uVar2 == 0) {
      PART(game_state,838940,1) = 0;
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      return;
    }
    poVar3 = tribe_get_shaman(game_state.tribes);
    if (poVar3 != (T_object *)0x0) {
      if (game_state.portrait_person != poVar3->id) {
        PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
        PART(game_state,838940,1) = 0;
        game_state.portrait_person = poVar3->id;
      }
      set_follow_camera_mode(2,0,uVar2);
      start_portrait_follow(8);
    }
  }
  return;
}
