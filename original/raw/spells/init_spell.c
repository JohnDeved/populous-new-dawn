#include "../original.h"

// 004c14c0
/* Pay for a spell and start its cooldown */

void init_spell(T_object *object)

{
  T_tribe *tribe;
  short *psVar1;
  byte bVar2;
  sbyte sVar3;
  ushort uVar4;
  undefined1 uVar5;
  undefined1 uVar6;
  byte bVar7;
  char cVar8;
  short sVar9;
  int iVar10;
  T_creation_args *pcVar11;
  int iVar12;
  T_object *poVar13;
  undefined2 uVar14;
  int iVar15;
  byte *pbVar16;
  byte bStack_5;
  undefined1 uStack_3;
  undefined2 uStack_2;

  iVar10 = (int)object->tribe;
  iVar15 = 0;
  tribe = game_state.tribes + iVar10;
  uVar14 = 0;
  if ((object->flags2 & 0x400) == 0) {
    pcVar11 = (T_creation_args *)0x0;
  }
  else {
    object->flags2 = object->flags2 & 0xfffffbff;
    creation_args_top = creation_args_top + -1;
    pcVar11 = creation_args_top;
  }
  if (pcVar11 != (T_creation_args *)0x0) {
    iVar15 = *(int *)pcVar11;
    uVar14 = (undefined2)*(undefined4 *)&pcVar11->field_0x4;
  }
  *(undefined2 *)&object->field_0x6a = uVar14;
  bVar7 = object->model;
  switch(bVar7) {
  case 1:
    face_person_casting(object);
    break;
  case 2:
    face_person_casting(object);
    break;
  case 3:
    face_person_casting(object);
    break;
  case 4:
    face_person_casting(object);
    break;
  case 5:
    face_person_casting(object);
    break;
  case 6:
    face_person_casting(object);
    break;
  case 7:
    face_person_casting(object);
    break;
  case 8:
    face_person_casting(object);
    break;
  case 9:
    face_person_casting(object);
    break;
  case 10:
    face_person_casting(object);
    break;
  case 0xb:
    face_person_casting(object);
    break;
  case 0xc:
    face_person_casting(object);
    break;
  case 0xd:
    face_person_casting(object);
    break;
  case 0xe:
    face_person_casting(object);
    break;
  case 0xf:
    face_person_casting(object);
    break;
  case 0x10:
    face_person_casting(object);
    break;
  case 0x11:
    face_person_casting(object);
    break;
  case 0x12:
    face_person_casting(object);
    break;
  case 0x13:
    face_person_casting(object);
    break;
  case 0x14:
    face_person_casting(object);
    break;
  case 0x15:
    face_person_casting(object);
    break;
  case 0x17:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x18:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x19:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x1a:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x1b:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x1c:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x1d:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
    goto joined_r0x004c1689;
  case 0x1e:
    bVar2 = *(byte *)((int)&object->flags2 + 2);
joined_r0x004c1689:
    if ((bVar2 & 0x10) == 0) {
      empty_unit_function(object);
      object->state = bVar7;
      init_object_state(object);
    }
    object->substate = 5;
    uVar4 = object->y;
    object->flags2 = object->flags2 | 0x40000000;
    sVar9 = object->height;
    *(ushort *)&object->field_0x6c = object->x;
    *(ushort *)&object->field_0x6e = uVar4;
    *(short *)&object->field_0x70 = sVar9;
  }
  if ((((byte)demo_flags & 0x10) == 0) && (game_state.tribes[iVar10].player_type != 1)) {
    game_state.tribes[iVar10].cast_cooldown = 0xc;
  }
  if ((game_state.tribes[iVar10].flags & 8) == 0) {
    add_mana(tribe,-iVar15);
  }
  uVar5 = (undefined1)(object->x >> 8);
  uVar6 = (undefined1)(object->y >> 8);
  iVar15 = (((CONCAT11(uVar6,uVar5) & 0xfefe) & 0xfe) * 2 |
           (CONCAT11(uVar6,uVar5) & 0xfefe) & 0xfe00) * 4 + 0x8a03e4;
  uStack_3 = (undefined1)((uint)iVar15 >> 8);
  uStack_2 = (undefined2)((uint)iVar15 >> 0x10);
  if (game_state.tribes[iVar10].player_type == 2) {
    iVar10 = 0;
    if (game_state.tribes_in_level != 0) {
      pbVar16 = &game_state.tribes[0].player_type;
      do {
        if (((*pbVar16 == 1) &&
            (iVar12 = is_own_territory((T_tribe *)(pbVar16 + -0xc1f),iVar15), iVar12 != 0)) &&
           (poVar13 = tribe_get_shaman(tribe), poVar13 != (T_object *)0x0)) {
          bVar7 = (byte)(poVar13->y >> 8);
          bStack_5 = bVar7 & 0xfe;
          *(uint *)(pbVar16 + -0x681) = CONCAT11(bVar7,(char)(poVar13->x >> 8)) & 0xfefe;
        }
        pbVar16 = pbVar16 + 0xc65;
        iVar10 = iVar10 + 1;
      } while (iVar10 < (int)(uint)game_state.tribes_in_level);
    }
  }
  else {
    iVar15 = has_spell_use_limit(tribe);
    if (iVar15 != 0) {
      if (((byte)game_state.game_flags & 0x20) == 0) {
        bVar7 = spell_table[object->model].max_stock;
      }
      else {
        bVar7 = spell_table[object->model].shaping_max_stock;
      }
      pbVar16 = (byte *)(iVar10 * 0xc65 + 0x89d706 + (uint)object->model * 4);
      bVar2 = *pbVar16;
      if (bVar2 < bVar7) {
        *pbVar16 = bVar2 + 1;
      }
      psVar1 = (short *)(iVar10 * 0xc65 + 0x89d708 + (uint)object->model * 4);
      if (*psVar1 == 0) {
        sVar9 = spell_use_recovery_time(tribe,(uint)object->model);
        *psVar1 = sVar9;
      }
    }
  }
  sVar3 = object->tribe;
  bVar7 = object->model;
  if (((sVar3 != player_tribe) && (spell_table[bVar7].announce != 0)) &&
     ((((byte)session_flags_2 & 8) == 0 && (cVar8 = add_message(4), cVar8 != -1)))) {
    set_message_spell(CONCAT13(uStack_3,CONCAT12(sVar3,CONCAT11(bStack_5,cVar8))),(uint)bVar7,
                 CONCAT22(uStack_2,CONCAT11(uStack_3,sVar3)));
    set_message_place(CONCAT13(uStack_3,CONCAT12(sVar3,CONCAT11(bStack_5,cVar8))),&object->x,
                      0xffffffff);
  }
  if (object->model < 0x16) {
    tribe->spells_cast[object->model] = tribe->spells_cast[object->model] + 1;
  }
  return;
}
