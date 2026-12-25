#include "../original.h"

// 0040a0c0
/* Switch dismantling of a building on or off, and convert or end its orders. */

uint32_t set_dismantling(T_building *building,char on)

{
  byte *pbVar1;
  sbyte sVar2;
  ushort uVar3;
  T_person *ppVar4;
  ushort uVar5;
  byte bVar6;
  int iVar7;
  T_person *ppVar8;
  T_order *poVar9;
  ushort *puVar10;
  int iVar11;
  int local_c;
  ushort local_4;
  ushort local_2;

  uVar3 = building->id;
  if (on == '\0') {
    building->building_flags = building->building_flags & 0x7fff;
    iVar11 = (int)(short)game_state.order_count;
    poVar9 = game_state.orders;
    while (iVar11 != 0) {
      if (((poVar9->references != 0) && (iVar11 = iVar11 + -1, poVar9->command == 10)) &&
         (poVar9->a == uVar3)) {
        poVar9->flags = poVar9->flags | 1;
      }
      poVar9 = poVar9 + 1;
    }
  }
  else {
    pbVar1 = (byte *)((int)&building->building_flags + 1);
    *pbVar1 = *pbVar1 | 0x80;
    sVar2 = objs0_mem[(short)building->sprite].shapes
            [(short)((int)((int)(short)building->angle +
                          ((int)(short)building->angle >> 0x1f & 0x1ffU)) >> 9)];
    poVar9 = game_state.orders;
    iVar11 = (int)(short)game_state.order_count;
    PART(local_c,0,2) =
         CONCAT11((char)((ushort)(((short)shapes[sVar2].inside_y +
                                  (ushort)shapes[sVar2].origin_y * -4) * 0x40 + building->anchor_y)
                        >> 8),
                  (char)((ushort)(((short)shapes[sVar2].inside_x +
                                  (ushort)shapes[sVar2].origin_x * -4) * 0x40 + building->anchor_x)
                        >> 8)) & 0xfefe;
    while (iVar11 != 0) {
      if (poVar9->references != 0) {
        iVar11 = iVar11 + -1;
        if ((order_types[poVar9->command].flags & 0x80000) != 0) {
          if ((order_types[poVar9->command].flags & 4) == 0) {
            uVar5 = poVar9->a;
          }
          else {
            uVar5 = (&game_state.cells[0].building)
                    [((poVar9->b & 0xfe) * 2 | poVar9->b & 0xfe00) * 2] & 0x3ff;
          }
          if (uVar3 == uVar5) {
            poVar9->command = 10;
            poVar9->a = uVar3;
            poVar9->b = (ushort)local_c;
            ppVar8 = game_state.tribes[building->tribe].people;
            iVar7 = (int)poVar9->references;
            while ((ppVar8 != (T_person *)0x0 && (iVar7 != 0))) {
              if (ppVar8->state == 10) {
                uVar5 = ppVar8->immediate_order;
                if (uVar5 == 0) {
                  uVar5 = ppVar8->orders[ppVar8->order_cursor];
                }
                if ((uint)uVar5 == ((int)(poVar9 + -0xec0d2) + 4) / 10) {
                  ppVar8->flags2 = ppVar8->flags2 | 0x10;
                  iVar7 = iVar7 + -1;
                }
              }
              ppVar8 = (T_person *)ppVar8->next_in_list;
            }
          }
        }
      }
      poVar9 = poVar9 + 1;
    }
    if ((building->inside != 0) && (uVar5 = allocate_person_order(), uVar5 != 0)) {
      local_2 = (ushort)local_c;
      local_4 = uVar3;
      fill_order(uVar5,10,(uint *)&local_4,0x20);
      puVar10 = building->occupants;
      local_c = 7;
      do {
        ppVar8 = (T_person *)0x0;
        if (((*puVar10 != 0) &&
            (ppVar4 = (T_person *)object_by_id[*puVar10], (ppVar4->flags2 & 1) == 0)) &&
           (ppVar4->class != 0)) {
          ppVar8 = ppVar4;
        }
        if (ppVar8 != (T_person *)0x0) {
          leave_building_slot((T_object *)building,(int)ppVar8);
          clear_person_orders(ppVar8);
          attach_person_order(ppVar8,uVar5,'\0');
          cancel_obstacle_steering((T_object *)ppVar8);
          if ((ppVar8->flags2 & 0x100000) == 0) {
            ppVar8->previous_state = ppVar8->state;
            if (((byte)game_state.game_flags & 2) == 0) {
              bVar6 = ppVar8->model;
LAB_0040a362:
              bVar6 = person_types[bVar6].default_state;
            }
            else {
              bVar6 = ppVar8->model;
              if (bVar6 != 7) goto LAB_0040a362;
              bVar6 = 0x27;
            }
            empty_unit_function(ppVar8);
            ppVar8->state = bVar6;
            init_object_state((T_object *)ppVar8);
          }
        }
        puVar10 = puVar10 + 1;
        local_c = local_c + -1;
        if (local_c == 0) {
          return;
        }
      } while( true );
    }
  }
  return;
}
