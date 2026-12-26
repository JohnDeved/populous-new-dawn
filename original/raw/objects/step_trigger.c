#include "../original.h"

// 004fb270
/* WARNING: Removing unreachable block (ram,0x004fbc3f) */
/* Worship site, Vault or hidden switch: count work, then clone the linked objects */

void step_trigger(T_object *object)

{
  uint *puVar1;
  byte bVar2;
  undefined2 uVar3;
  T_person *ppVar4;
  T_building *pbVar5;
  undefined2 uVar6;
  bool bVar7;
  bool bVar8;
  byte bVar9;
  char cVar10;
  short sVar11;
  int iVar12;
  short *psVar13;
  T_object *poVar14;
  uint uVar15;
  int iVar16;
  T_object *poVar17;
  ushort uVar18;
  int iVar19;
  undefined2 extraout_var;
  int iVar20;
  T_building *building;
  T_object *poVar21;
  ushort *puVar22;
  bool bVar23;
  undefined2 local_34;
  undefined2 local_32;
  undefined2 local_30;
  ushort local_2e;
  T_object *local_2c;
  int local_24;
  T_person *local_18;
  ushort *local_14;
  ushort uStack_e;
  struct __attribute__((packed)) { ushort local_c; ushort local_a; undefined4 local_8; int local_4; } frame_c;

  local_18 = (T_person *)0x0;
  local_24 = 0;
  bVar23 = false;
  bVar8 = false;
  if (((byte)game_state.game_flags & 0x20) != 0) {
    return;
  }
  if (object->field_0x6e != '\0') {
    update_stone_head(object,0,0,0);
    if (1 < (byte)object->field_0x6e) {
      bVar2 = object->field_0x6d;
      if ((bVar2 & 1) == 0) {
        bVar9 = bVar2 & 0xfe;
      }
      else {
        bVar9 = bVar2 | 1;
      }
      object->field_0x6d = bVar9;
      if ((object->field_0x6d & 1) != 0) {
        object->field_0x6e = 1;
      }
      update_stone_head(object,0,0,bVar2 & 1);
    }
    object->field_0x6d = object->field_0x6d & 0xfd;
    object->field_0x6e = 0;
    *(undefined4 *)&object->field_0x96 = 0;
    *(undefined4 *)&object->field_0x86 = 0;
    *(undefined4 *)&object->field_0x8a = 0;
  }
  if ((object->field_0x6d & 1) == 0) {
    if (*(short *)&object->field_0x90 == 0) {
      return;
    }
    sVar11 = *(short *)&object->field_0x90 + -1;
    *(short *)&object->field_0x90 = sVar11;
    if (sVar11 != 0) {
      return;
    }
    object->field_0x6d = object->field_0x6d | 1;
    object->field_0x6e = 1;
    update_stone_head(object,0,0,1);
    return;
  }
  cVar10 = object->field_0x68;
  switch(cVar10) {
  case '\0':
  case '\x03':
  case '\x05':
    if ((object->counter & 3) == 0) {
      local_2c = (T_object *)0x0;
      object->field_0xa0 = 0xff;
      *(undefined4 *)&object->field_0x86 = 0;
      *(undefined4 *)&object->field_0x8a = 0;
      bVar2 = object->field_0x69;
      iVar16 = (uint)bVar2 * 2 + 1;
      local_2e = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8)) & 0xfefe;
      PART(local_32,0,1) = (char)local_2e;
      PART(local_32,0,1) = (char)local_32 + bVar2 * -2;
      PART(local_32,1,1) = (char)(local_2e >> 8);
      PART(local_32,1,1) = PART(local_32,1,1) + bVar2 * -2;
      iVar19 = iVar16;
      local_34 = local_32;
      if (*(int *)&object->field_0x9a == 0) {
        for (; iVar20 = iVar16, iVar19 != 0; iVar19 = iVar19 + -1) {
          for (; iVar20 != 0; iVar20 = iVar20 + -1) {
            for (poVar14 = object_by_id
                           [(short)(&game_state.cells[0].first_object)
                                   [((local_34 & 0xfe) * 2 | local_34 & 0xfe00) * 2]];
                poVar14 != (T_object *)0x0; poVar14 = object_by_id[poVar14->cell_next]) {
              if ((poVar14->class == 1) &&
                 ((((cVar10 != '\x03' && (cVar10 != '\x05')) || (poVar14->model == 7)) &&
                  (((poVar14->flags4 & 0x800) == 0 && (poVar14->tribe != -1)))))) {
                *(short *)(&object->field_0x86 + poVar14->tribe * 2) =
                     *(short *)(&object->field_0x86 + poVar14->tribe * 2) + 1;
              }
            }
            local_34 = CONCAT11(PART(local_34,1,1),(char)local_34 + '\x02');
          }
          local_34 = CONCAT11(PART(local_34,1,1) + '\x02',(char)local_32);
        }
        iVar19 = 0;
        iVar16 = 0;
        object->field_0xa0 = 0;
        do {
          sVar11 = *(short *)(&object->field_0x86 + iVar19 * 2);
          if (iVar16 < sVar11) {
            object->field_0xa0 = (char)iVar19;
            iVar16 = (int)sVar11;
          }
          iVar19 = iVar19 + 1;
        } while (iVar19 < 4);
      }
      else {
        if (((*(ushort *)&object->field_0x92 != 0) &&
            (poVar14 = object_by_id[*(ushort *)&object->field_0x92], (poVar14->flags2 & 1) == 0)) &&
           (poVar14->class != 0)) {
          local_2c = poVar14;
        }
        if (local_2c == (T_object *)0x0) {
          PART(frame_c.local_8,0,2) = object->x;
          PART(frame_c.local_8,2,2) = object->y;
          poVar14 = stone_heads;
          do {
            poVar17 = poVar14;
            local_2c = (T_object *)0x0;
            if (poVar17 == (T_object *)0x0) break;
            poVar14 = poVar17->next_in_list;
          } while (((((poVar17->flags2 & 1) != 0) || (poVar17->state == 0xc)) ||
                   ((poVar17->flags2 & 0x20000) == 0)) ||
                  ((((poVar17->x ^ (undefined2)frame_c.local_8) & 0xfe00) != 0 ||
                   (local_2c = poVar17, ((poVar17->y ^ PART(frame_c.local_8,2,2)) & 0xfe00) != 0))));
          if (local_2c != (T_object *)0x0) {
            *(ushort *)&object->field_0x92 = local_2c->id;
          }
        }
        if (local_2c != (T_object *)0x0) {
          switch(((int)(short)local_2c->angle + 0x400U & 0x600) >> 9) {
          case 0:
            local_32 = CONCAT11(PART(local_32,1,1) + bVar2 * '\x02',(char)local_32);
            local_34 = local_32;
            break;
          case 1:
            local_32 = CONCAT11(PART(local_32,1,1),(char)local_32 + bVar2 * '\x02');
            local_34 = local_32;
            break;
          case 2:
            local_32 = CONCAT11(PART(local_32,1,1) + bVar2 * -2,(char)local_32);
            local_34 = local_32;
            break;
          case 3:
            local_32 = CONCAT11(PART(local_32,1,1),(char)local_32 + bVar2 * -2);
            local_34 = local_32;
          }
        }
        for (; iVar20 = iVar16, iVar19 != 0; iVar19 = iVar19 + -1) {
          for (; iVar20 != 0; iVar20 = iVar20 + -1) {
            for (ppVar4 = (T_person *)
                          object_by_id
                          [(short)(&game_state.cells[0].first_object)
                                  [((local_34 & 0xfe) * 2 | local_34 & 0xfe00) * 2]];
                ppVar4 != (T_person *)0x0; ppVar4 = (T_person *)object_by_id[ppVar4->cell_next]) {
              if ((((ppVar4->class == 1) &&
                   ((((cVar10 != '\x03' && (cVar10 != '\x05')) || (ppVar4->model == 7)) &&
                    ((((ppVar4->flags4 & 0x800) == 0 && (ppVar4->tribe != -1)) &&
                     (iVar12 = has_active_order(ppVar4,0x1b), iVar12 != 0)))))) &&
                  ((ppVar4->speed == 0 || (local_2c == (T_object *)0x0)))) && (ppVar4->substate != 0))
              {
                *(short *)(&object->field_0x86 + ppVar4->tribe * 2) =
                     *(short *)(&object->field_0x86 + ppVar4->tribe * 2) + 1;
                local_18 = ppVar4;
              }
            }
            local_34 = CONCAT11(PART(local_34,1,1),(char)local_34 + '\x02');
          }
          local_34 = CONCAT11(PART(local_34,1,1) + '\x02',(char)local_32);
        }
        iVar19 = 0;
        iVar16 = 0;
        object->field_0xa0 = 0;
        do {
          sVar11 = *(short *)(&object->field_0x86 + iVar19 * 2);
          if (iVar16 < sVar11) {
            object->field_0xa0 = (char)iVar19;
            iVar16 = (int)sVar11;
          }
          iVar19 = iVar19 + 1;
        } while (iVar19 < 4);
        if (local_2c != (T_object *)0x0) {
          open_activity_panel(local_2c);
          if ((iVar16 == 0) || (local_18->tribe == player_tribe)) {
            object->field_0x6d = object->field_0x6d & 0xbf;
          }
          else if ((object->field_0x6d & 0x40) == 0) {
            if ((((byte)session_flags_2 & 8) == 0) && (cVar10 = add_message(6), cVar10 != -1)) {
              set_message_tribe(cVar10,CONCAT31((int3)((uint)local_18 >> 8),local_18->tribe));
              set_message_place(cVar10,&local_2c->x,CONCAT22(extraout_var,local_2c->angle));
            }
            object->field_0x6d = object->field_0x6d | 0x40;
          }
        }
      }
      if (object->field_0x6f == '\0') {
        iVar20 = 0;
        psVar13 = (short *)&object->field_0x86;
        iVar19 = 4;
        do {
          if (*psVar13 != 0) {
            iVar20 = iVar20 + 1;
          }
          psVar13 = psVar13 + 1;
          iVar19 = iVar19 + -1;
        } while (iVar19 != 0);
        if (1 < iVar20) {
          object->field_0x6f = 8;
        }
      }
      else {
        object->field_0x6f = object->field_0x6f + -1;
      }
      iVar20 = (int)*(short *)&object->field_0x8e;
      iVar19 = iVar20 * iVar20;
      if (iVar16 == 0) {
        if ((*(int *)&object->field_0x96 != 0) &&
           (iVar19 = *(int *)&object->field_0x96 - iVar19, *(int *)&object->field_0x96 = iVar19,
           iVar19 < 0)) {
          *(undefined4 *)&object->field_0x96 = 0;
        }
        if ((object->field_0x6d & 8) != 0) {
          object->field_0x6d = object->field_0x6d & 0xf7;
          update_stone_head(object,0,0,0);
        }
      }
      else {
        if (iVar20 < iVar16) {
          iVar16 = iVar20;
        }
        iVar16 = (iVar20 - iVar16) + 1;
        iVar16 = iVar19 / (iVar16 * iVar16) + *(int *)&object->field_0x96;
        iVar19 = *(int *)&object->field_0x9a * iVar19;
        *(int *)&object->field_0x96 = iVar16;
        bVar23 = iVar19 - iVar16 == 0 || iVar19 < iVar16;
        if (bVar23) {
          *(int *)&object->field_0x96 = iVar19;
        }
        if ((object->field_0x6d & 8) == 0) {
          object->field_0x6d = object->field_0x6d | 8;
          update_stone_head(object,0,0,0);
        }
      }
    }
    break;
  case '\x01':
    sVar11 = *(short *)&object->field_0x86 + 1;
    *(short *)&object->field_0x86 = sVar11;
    if (*(short *)&object->field_0x8e <= sVar11) {
      bVar23 = true;
    }
    break;
  case '\x02':
    cVar10 = is_tribe_out((int)*(short *)&object->field_0x8e);
    if (cVar10 != '\0') {
      bVar23 = true;
    }
    break;
  case '\x04':
    object->field_0xa0 = player_tribe;
    if ((object->counter & 3) == 0) {
      building = (T_building *)0x0;
      bVar7 = false;
      ppVar4 = game_state.tribes[player_tribe].shaman;
      if (((ppVar4 != (T_person *)0x0) && (ppVar4->state == 10)) && (ppVar4->order_state == 0x21)) {
        if (((*(ushort *)&object->field_0x92 != 0) &&
            (pbVar5 = (T_building *)object_by_id[*(ushort *)&object->field_0x92],
            (pbVar5->flags2 & 1) == 0)) && (pbVar5->class != 0)) {
          building = pbVar5;
        }
        if (building == (T_building *)0x0) {
          local_30 = CONCAT11((char)(object->y >> 8),(char)(object->x >> 8));
          uVar18 = (&game_state.cells[0].building)[((local_30 & 0xfe) * 2 | local_30 & 0xfe00) * 2]
                   & 0x3ff;
          building = (T_building *)object_by_id[uVar18];
          if ((building == (T_building *)0x0) ||
             (*(ushort *)&object->field_0x92 = uVar18, building == (T_building *)0x0))
          goto LAB_004fb92c;
        }
        open_activity_panel(building);
        poVar14 = building_at_person((T_object *)ppVar4,'\x12');
        if ((poVar14 != (T_object *)0x0) ||
           ((building_outside_point(building,(short *)&frame_c.local_c),
            ((ppVar4->x ^ frame_c.local_c) & 0xfe00) == 0 && (((ppVar4->y ^ frame_c.local_a) & 0xfe00) == 0)))) {
          bVar7 = true;
        }
      }
LAB_004fb92c:
      *(undefined2 *)(&object->field_0x86 + player_tribe * 2) = 0;
      if (bVar7) {
        *(undefined2 *)(&object->field_0x86 + player_tribe * 2) = 1;
        if (*(int *)&object->field_0x96 < *(int *)&object->field_0x9a) {
          iVar16 = *(int *)&object->field_0x96 + 1;
LAB_004fb971:
          *(int *)&object->field_0x96 = iVar16;
        }
      }
      else if (*(int *)&object->field_0x96 != 0) {
        iVar16 = *(int *)&object->field_0x96 + -1;
        goto LAB_004fb971;
      }
    }
  }
  if ((object->field_0x6d & 2) == 0) {
    if (bVar23) {
      if (object->field_0x6a != '\0') {
        uVar15 = game_state.random * 0x24a1 + 0x24df;
        game_state.random = uVar15 >> 0xd | uVar15 * 0x80000;
        bVar23 = game_state.random % (uint)(byte)object->field_0x6a == 0;
      }
      goto LAB_004fb9db;
    }
  }
  else {
    bVar23 = true;
LAB_004fb9db:
    if ((bVar23) && (*(short *)&object->field_0x9e == 0)) {
      if (object->field_0x68 == '\x03') {
        uVar3 = object->x;
        uVar6 = object->y;
        *(undefined2 *)&object->field_0x9e = 0x33;
        poVar14 = stone_heads;
        do {
          poVar17 = poVar14;
          poVar21 = (T_object *)0x0;
          if (poVar17 == (T_object *)0x0) break;
          poVar14 = poVar17->next_in_list;
        } while (((((poVar17->flags2 & 1) != 0) || (poVar17->state == 0xc)) ||
                 ((poVar17->flags2 & 0x20000) == 0)) ||
                ((((poVar17->x ^ uVar3) & 0xfe00) != 0 ||
                 (poVar21 = poVar17, ((poVar17->y ^ uVar6) & 0xfe00) != 0))));
        if (poVar21 != (T_object *)0x0) {
          update_stone_head(object,poVar21,1,0);
        }
      }
      else {
        *(undefined2 *)&object->field_0x9e = 0;
      }
    }
  }
  if (*(short *)&object->field_0x9e != 0) {
    sVar11 = *(short *)&object->field_0x9e + -1;
    *(short *)&object->field_0x9e = sVar11;
    bVar23 = sVar11 < 1;
  }
  if (!bVar23) {
    return;
  }
  frame_c.local_4 = 10;
  local_14 = (ushort *)&object->field_0x72;
  do {
    if (*local_14 != 0) {
      bVar23 = true;
      poVar14 = object_by_id[*local_14];
      cVar10 = model_may_share_cell((ushort)poVar14->model,(ushort)poVar14->class);
      if ((cVar10 == '\0') && (iVar16 = same_model_in_cell(poVar14), iVar16 != 0)) {
        if ((*(char *)(iVar16 + 0x2a) == '\x06') && (*(char *)(iVar16 + 0x2b) == '\x06')) {
          object->field_0x6d = object->field_0x6d | 1;
          object->field_0x6e = 1;
          update_stone_head(object,0,0,1);
        }
        else {
          bVar23 = false;
        }
      }
      if (bVar23) {
        if ((object->field_0x71 == '\0') || (bVar2 = object->field_0xa0, bVar2 == 0xff)) {
          bVar2 = poVar14->tribe;
        }
        poVar17 = create_object(poVar14->class,poVar14->model,bVar2,(T_position *)&poVar14->x);
        if (poVar17 != (T_object *)0x0) {
          copy_object_template(poVar17,poVar14);
          if ((object->field_0x71 != '\0') && (object->field_0xa0 != 0xff)) {
            poVar17->tribe = bVar2;
          }
          step_object(poVar17);
          cVar10 = object->field_0xa0;
          if ((((cVar10 != -1) && (poVar17->class == 6)) && (poVar17->model == 2)) &&
             (poVar17->field_0x7d == '\x01')) {
            *(undefined2 *)&poVar17->field_0x7a = 0x52;
            poVar17->field_0x7e = cVar10;
            poVar17->field_0x7f = 6;
            play_sound(0,0x70,1);
          }
        }
      }
    }
    local_14 = local_14 + 1;
    frame_c.local_4 = frame_c.local_4 + -1;
  } while (frame_c.local_4 != 0);
  *(undefined4 *)&object->field_0x96 = 0;
  cVar10 = object->field_0x6b;
  if (cVar10 != '\0') {
    if (cVar10 < '\x01') {
      local_24 = 1;
      goto LAB_004fbc07;
    }
    object->field_0x6b = cVar10 + -1;
    if ((char)(cVar10 + -1) == '\0') {
      bVar8 = true;
      goto LAB_004fbc07;
    }
  }
  local_24 = *(short *)&object->field_0x94 + 1;
LAB_004fbc07:
  if (local_24 != 0) {
    if ((object->field_0x6d & 4) == 0) {
      object->field_0x6d = object->field_0x6d | 4;
      *(int *)&object->field_0x9a =
           *(int *)&object->field_0x9a +
           (int)(short)((int)((int)*(short *)&object->field_0xa2 +
                             ((int)*(short *)&object->field_0xa2 >> 0x1f & 3U)) >> 2);
    }
    object->field_0x6d = object->field_0x6d & 0xfe;
    update_stone_head(object,0,0,0);
    *(short *)&object->field_0x90 = (short)local_24 + -1;
  }
  if (!bVar8) {
    return;
  }
  puVar22 = (ushort *)&object->field_0x72;
  iVar16 = 10;
  do {
    if ((*puVar22 != 0) && (cVar10 = trigger_link_shared(object,*puVar22), cVar10 == '\0')) {
      poVar14 = object_by_id[*puVar22];
      puVar1 = &poVar14->flags3;
      *puVar1 = *puVar1 | 0x40;
      delete_object(poVar14);
    }
    puVar22 = puVar22 + 1;
    iVar16 = iVar16 + -1;
  } while (iVar16 != 0);
  delete_object(object);
  return;
}
