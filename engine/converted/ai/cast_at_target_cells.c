#include "../original.h"

// 004d11b0
/* Cast the first usable listed spell at the first target cell with enemies; clear cells checked */

void cast_at_target_cells(T_tribe *param_1,T_object *param_2)

{
  bool bVar1;
  byte bVar2;
  int iVar3;
  undefined2 extraout_var;
  undefined2 uVar4;
  uint spell_type;
  byte *pbVar5;
  ushort *puVar6;
  struct __attribute__((packed)) { ushort local_36; undefined2 uStack_34; undefined2 uStack_32; int local_30; int local_2c; undefined1 local_28[4]; int local_24; char gap_18[8]; ushort local_18; char tail[22]; } frame_36;

  bVar1 = false;
  frame_36.local_2c = 0;
  puVar6 = param_1->spell_target_cells;
  do {
    if (bVar1) {
      return;
    }
    if (*puVar6 != 0) {
      summarize_spell_enemies(param_1,frame_36.local_28,*puVar6,4,0);
      frame_36.local_18 = *puVar6;
      if (frame_36.local_24 != 0) {
        frame_36.uStack_34 = 0;
        frame_36.uStack_32 = 0;
        pbVar5 = param_1->spell_entries + 8;
        filter_spell_entries(param_1,frame_36.local_18,frame_36.local_28);
        frame_36.local_30 = 0;
        do {
          if (CONCAT22(frame_36.uStack_32,frame_36.uStack_34) != 0) break;
          spell_type = (uint)*pbVar5;
          if ((((spell_type != 0) && (pbVar5[1] != 0)) &&
              (iVar3 = computer_spell_allowed(param_2,spell_type), iVar3 != 0)) &&
             (iVar3 = computer_spell_in_range
                                (param_2,CONCAT22((short)((uint)iVar3 >> 0x10),*puVar6),spell_type),
             iVar3 != 0)) {
            uVar4 = extraout_var;
            if (spell_type == 0) {
              bVar2 = 0;
            }
            else if (spell_type == 0xb) {
              uVar4 = 0;
              bVar2 = terrain_categories
                      [(&game_state.cells[0].category)
                       [((frame_36.local_18 & 0xfe) * 2 | frame_36.local_18 & 0xfe00) * 4] & 0xf].kind & 1;
            }
            else {
              bVar2 = 1;
            }
            if ((bVar2 != 0) &&
               (iVar3 = choose_spell_target(param_1,spell_type,CONCAT22(uVar4,*puVar6),&frame_36.local_36,0),
               iVar3 != 0)) {
              cast_computer_spell(param_1,spell_type,frame_36.local_36);
              frame_36.uStack_34 = 1;
              frame_36.uStack_32 = 0;
            }
          }
          pbVar5 = pbVar5 + 0xc;
          frame_36.local_30 = frame_36.local_30 + 1;
        } while (frame_36.local_30 < 8);
        bVar1 = true;
      }
      *puVar6 = 0;
    }
    puVar6 = puVar6 + 1;
    frame_36.local_2c = frame_36.local_2c + 1;
    if (3 < frame_36.local_2c) {
      return;
    }
  } while( true );
}
