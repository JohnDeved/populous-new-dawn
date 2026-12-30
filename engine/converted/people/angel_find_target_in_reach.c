#include "../original.h"

// 004dac20
/* Next target of the Angel within 12 cells: a person, or an occupant of the chosen building */

ushort angel_find_target_in_reach(T_building *building)

{
  T_object *poVar1;
  bool bVar2;
  undefined3 uVar3;
  ushort uVar4;
  uint uVar5;
  T_object *poVar6;
  ushort *puVar7;
  T_object *poVar8;
  int iVar9;
  struct __attribute__((packed)) { byte local_f; ushort local_e; char local_c; undefined1 uStack_b[3]; int local_8; undefined2 local_4; char tail[2]; } frame_f;

  uVar5 = 0;
  if (building->finished_model == 0) {
    uVar3 = 0;
    if (1 < (byte)building->anchor_y) {
      uVar3 = 8;
    }
    (*(uint32_t *)&frame_f.local_c) = CONCAT31(uVar3,0x13);
    frame_f.local_4 = 0xc0c;
    uVar4 = CONCAT11((char)(building->y >> 8),(char)(building->x >> 8));
    frame_f.local_e = uVar4 & 0xfefe;
    frame_f.local_8 = ((uVar4 & 0xfffe) & 0xfeff) << 0x10;
    uVar4 = select_firewarrior_target((T_object *)building,&frame_f.local_c,&frame_f.local_f,0);
    uVar5 = (uint)uVar4;
    if ((uVar5 != 0) && (frame_f.local_f != 2)) {
      if (frame_f.local_f != 3) {
        return 0;
      }
      poVar8 = (T_object *)0x0;
      if (((uVar4 != 0) && (poVar1 = object_by_id[uVar5], (poVar1->flags2 & 1) == 0)) &&
         (poVar1->class != 0)) {
        poVar8 = poVar1;
      }
      bVar2 = false;
      if ((poVar8 != (T_object *)0x0) && (poVar8->field_0xa6 != '\0')) {
        iVar9 = 0;
        puVar7 = (ushort *)&poVar8->field_0x86;
        do {
          if (*puVar7 != 0) {
            poVar1 = object_by_id[*puVar7];
            poVar6 = (T_object *)0x0;
            if (((poVar1->flags2 & 1) == 0) && (poVar1->class != 0)) {
              poVar6 = poVar1;
            }
            if (poVar6 != (T_object *)0x0) {
              bVar2 = true;
              goto LAB_004dad3d;
            }
          }
          puVar7 = puVar7 + 1;
          iVar9 = iVar9 + 1;
          if (5 < iVar9) {
LAB_004dad3d:
            if (bVar2) {
              return (int)*(short *)(&poVar8->field_0x86 + iVar9 * 2);
            }
            return 0;
          }
        } while( true );
      }
    }
  }
  else {
    iVar9 = *(int *)((int)&game_state + (uint)(building->tribe == 1) * -0xc65 + 0x1552);
    if (iVar9 != 0) {
      uVar5 = (uint)*(ushort *)(iVar9 + 0x24);
    }
  }
  return uVar5;
}
