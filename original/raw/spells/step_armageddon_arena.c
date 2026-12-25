#include "../original.h"

// 004772e0
/* Run Armageddon's phases: ground and stones, armies taking their places, then the fight */

void step_armageddon_arena(T_object *object)

{
  byte bVar1;
  bool bVar2;
  char cVar3;
  short sVar4;
  uint uVar5;
  uint uVar6;
  int iVar7;
  int iVar8;
  undefined4 uVar9;
  int iVar10;

  bVar2 = false;
  bVar1 = object->substate;
  if (bVar1 == 0) {
    if ((object->flags2 & 0x40000000) != 0) {
      object->field_0x88 = 0;
      object->field_0x84 = 1;
      object->field_0x85 = 1;
      object->field_0x86 = 1;
      *(undefined2 *)&object->field_0x72 = 0x80;
      object->flags2 = object->flags2 & 0xbfffffff;
    }
    if (object->field_0x84 != '\0') {
      cVar3 = raise_arena_ground(object);
      object->field_0x84 = cVar3 == '\0';
    }
    if (object->field_0x86 != '\0') {
      cVar3 = lower_reincarnation_stones(object);
      object->field_0x86 = cVar3 == '\0';
    }
    if (object->field_0x84 == '\0') {
      object->substate = 1;
      object->flags2 = object->flags2 | 0x40000000;
    }
  }
  else if (bVar1 == 1) {
    if ((object->flags2 & 0x40000000) != 0) {
      *(undefined2 *)&object->field_0x6c = 0x18;
      *(undefined2 *)&object->field_0x74 = 100;
      object->flags2 = object->flags2 & 0xbfffffff;
      place_arena_shamans(object);
    }
    if ((*(short *)&object->field_0x6c != 0) &&
       (sVar4 = *(short *)&object->field_0x6c + -1, *(short *)&object->field_0x6c = sVar4,
       sVar4 == 0)) {
      object->field_0x87 = 1;
    }
    if (object->field_0x87 != '\0') {
      cVar3 = send_armies_to_places(object);
      object->field_0x87 = cVar3 == '\0';
    }
    if ((((*(short *)&object->field_0x6c == 0) && (object->field_0x87 == '\0')) &&
        (*(short *)&object->field_0x74 != 0)) &&
       (sVar4 = *(short *)&object->field_0x74 + -1, *(short *)&object->field_0x74 = sVar4,
       sVar4 == 0)) {
      object->substate = 2;
      object->flags2 = object->flags2 | 0x40000000;
    }
  }
  else if (bVar1 == 2) {
    if ((object->flags2 & 0x40000000) != 0) {
      object->flags2 = object->flags2 & 0xbfffffff;
      uVar6 = game_state.random * 0x24a1 + 0x24df;
      uVar5 = uVar6 >> 0xd;
      game_state.random = uVar5 | uVar6 * 0x80000;
      *(undefined2 *)&object->field_0x7a = 0x26;
      *(undefined2 *)&object->draw_stage = 0x80;
      *(ushort *)&object->field_0x76 = ((ushort)uVar5 & 0x1f) + 0x20;
    }
    if ((*(short *)&object->field_0x7a != 0) &&
       (sVar4 = *(short *)&object->field_0x7a + -1, *(short *)&object->field_0x7a = sVar4,
       sVar4 == 0)) {
      start_arena_fight(object);
      bVar2 = true;
    }
    if (*(short *)&object->field_0x7a == 0) {
      cast_arena_shaman_spells(object);
      if (*(short *)&object->draw_stage != 0) {
        *(short *)&object->draw_stage = *(short *)&object->draw_stage + -1;
      }
    }
  }
  bVar1 = object->field_0x88;
  if (((bVar1 != 0) && ((object->counter & 0x1f) == 0)) && (bVar1 < 4)) {
    object->field_0x88 = bVar1 + 1;
  }
  iVar8 = 0;
  iVar10 = 0x89d1c8;
  if (game_state.tribe_count != 0) {
    do {
      cVar3 = is_tribe_out(iVar8);
      if (cVar3 == '\0') {
        if (object->substate == 1) {
          iVar7 = (int)*(short *)(iVar10 + 0xa99);
          if (0 < iVar7) {
            if (iVar7 < 6) {
              uVar9 = 0x2d;
            }
            else {
              uVar9 = 0x2e;
              if (0x11 < iVar7) {
                uVar9 = 0x2f;
              }
            }
            iVar7 = *(int *)(iVar10 + 0x91d) - iVar7;
            uVar5 = (int)(iVar7 + (iVar7 >> 0x1f & 3U)) >> 2;
            if ((int)uVar5 < 2) {
              uVar5 = 2;
            }
            uVar6 = game_state.random * 0x24a1 + 0x24df;
            game_state.random = uVar6 >> 0xd | uVar6 * 0x80000;
            if (game_state.random % uVar5 == 1) {
              play_sound(*(undefined4 *)(iVar10 + 0x881),uVar9,0);
            }
          }
        }
        else if ((((object->substate == 2) && (*(short *)&object->field_0x7a == 0)) &&
                 (*(short *)&object->draw_stage != 0)) &&
                (uVar6 = game_state.random * 0x24a1 + 0x24df, uVar5 = uVar6 >> 0xd,
                game_state.random = uVar5 | uVar6 * 0x80000, (uVar5 & 1) == 0)) {
          bVar2 = true;
        }
        if (bVar2) {
          play_sound(*(undefined4 *)(iVar10 + 0x881),0x30,0);
        }
      }
      iVar8 = iVar8 + 1;
      iVar10 = iVar10 + 0xc65;
    } while (iVar8 < (int)(uint)game_state.tribe_count);
  }
  if ((object->counter & 7) == 0) {
    iVar8 = 0;
    if (game_state.tribe_count != 0) {
      do {
        is_tribe_out(iVar8);
        iVar8 = iVar8 + 1;
      } while (iVar8 < (int)(uint)game_state.tribe_count);
    }
    if ((((byte)session_flags & 8) == 0) && ((PART(session_flags,3,1) & 2) != 0)) {
      object->field_0x8a = 1;
    }
  }
  if ((object->field_0x8a != '\0') && (end_armageddon(0), game_state.armageddon != (T_object *)0x0)) {
    remove_object(game_state.armageddon);
    game_state.armageddon = (T_object *)0x0;
  }
  return;
}
