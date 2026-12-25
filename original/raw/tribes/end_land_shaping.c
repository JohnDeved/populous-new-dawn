#include "../original.h"

// 0041c520
/* End the building phase: create the Shamans and restore the stored spells */

void end_land_shaping(void)

{
  byte bVar1;
  T_person *ppVar2;
  bool bVar3;
  T_object *poVar4;
  int tribe_num;
  int spell_type;
  int iVar5;
  int iVar6;

  if ((game_state.game_flags & 0x20) != 0) {
    tribe_num = 0;
    recount_tribes();
    iVar6 = 0x89d1c8;
    do {
      if (*(char *)(iVar6 + 0xc20) != '\0') {
        if (*(T_person **)(iVar6 + 0x89d) != (T_person *)0x0) {
          remove_person(*(T_person **)(iVar6 + 0x89d));
        }
        create_object(1,7,(byte)tribe_num,(T_position *)(iVar6 + 0x911));
        *(uint *)(iVar6 + 0x93d) = *(uint *)(iVar6 + 0x93d) & 0xfffffffe;
        poVar4 = create_object(7,8,(byte)tribe_num,(T_position *)(iVar6 + 0x911));
        if (poVar4 != (T_object *)0x0) {
          wave_converts_wild(poVar4);
        }
        spell_type = 1;
        do {
          bVar1 = *(byte *)(iVar6 + 0xc3c + spell_type);
          set_spell_stock(tribe_num,spell_type,(uint)(bVar1 & 0xf));
          iVar5 = spell_type + 1;
          set_gift_count(tribe_num,spell_type,bVar1 >> 4);
          spell_type = iVar5;
        } while (iVar5 < 0x1f);
      }
      tribe_num = tribe_num + 1;
      iVar6 = iVar6 + 0xc65;
    } while (tribe_num < 4);
    game_state.game_flags = game_state.game_flags & 0xffffffdf;
    set_pointer_tool(0,game_state.tribes + player_tribe);
    ppVar2 = game_state.tribes[player_tribe].shaman;
    if (ppVar2 != (T_person *)0x0) {
      bVar3 = true;
      if ((((DAT_0089bc17 != '\0') && (ppVar2->x == DAT_0089bbff)) && (ppVar2->y == DAT_0089bc01))
         && (cam_1_angle_related == -1)) {
        bVar3 = false;
      }
      if (bVar3) {
        DAT_0089bc17 = '\0';
        plan_camera_motion(&ppVar2->x,0xffffffff);
      }
      cancel_flyby();
      PART(game_state,838943,1) = PART(game_state,838943,1) & 0xfd;
      DAT_0089c6e3 = 0;
      PART(game_state,838940,1) = 0;
    }
    close_panel(DAT_0068c6c5);
    choose_spells_panel(0);
    show_spells_tab();
    enable_all_tabs();
    open_panel(DAT_0068c6c5);
  }
  return;
}
