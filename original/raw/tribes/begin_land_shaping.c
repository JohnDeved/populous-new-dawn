#include "../original.h"

// 0041c140
/* Network option: 120 seconds of land shaping without Shamans; hand out the land spells */

void begin_land_shaping(void)

{
  ushort *puVar1;
  ushort uVar2;
  T_object *poVar3;
  uint uVar4;
  byte bVar5;
  char cVar6;
  T_object *poVar7;
  ushort *puVar8;
  int iVar9;
  sbyte (*pasVar10) [2];
  ushort *puVar11;
  int spell_type;
  int iVar12;
  ushort local_36;
  undefined4 local_34;
  char cStack_2e;
  char cStack_2d;
  byte bStack_2c;
  char cStack_2b;
  ushort local_2a;
  int local_28;
  int local_24;
  struct __attribute__((packed)) { T_position local_20; char gap_18[2]; T_position local_18; char gap_10[2]; undefined1 local_10[16]; } frame_20;

  if ((game_state.game_flags & 0x20) == 0) {
    game_state.game_flags = game_state.game_flags | 0x20;
    game_state.land_shaping_end_turn = land_shaping_seconds * 0xc + game_state.turn;
    recount_tribes();
    local_24 = 0;
    local_28 = 0x89d1c8;
    do {
      if (*(char *)(local_28 + 0xc20) != '\0') {
        puVar1 = (ushort *)(local_28 + 0x911);
        mark_reincarnation_site(puVar1,0xffffffff,0);
        frame_20.local_18.x = puVar1[0];
        frame_20.local_18.y = puVar1[1];
        frame_20.local_18.height = *(short *)(local_28 + 0x915);
        iVar9 = *(int *)(local_28 + 0x89d);
        if (iVar9 != 0) {
          PART(frame_20.local_18,0,4) = *(undefined4 *)(iVar9 + 0x3d);
          frame_20.local_18.height = *(short *)(iVar9 + 0x41);
          remove_person(*(T_person **)(local_28 + 0x89d));
        }
        iVar9 = 8;
        puVar11 = (ushort *)(local_28 + 0xa0d);
        puVar8 = puVar11;
        do {
          poVar7 = (T_object *)0x0;
          if (((*puVar8 != 0) && (poVar3 = object_by_id[*puVar8], (poVar3->flags2 & 1) == 0)) &&
             (poVar3->class != 0)) {
            poVar7 = poVar3;
          }
          if (poVar7 != (T_object *)0x0) {
            delete_object(poVar7);
          }
          puVar8 = puVar8 + 1;
          iVar9 = iVar9 + -1;
        } while (iVar9 != 0);
        *(uint *)(local_28 + 0x93d) = *(uint *)(local_28 + 0x93d) & 0xfffffffe;
        puVar1[0] = frame_20.local_18.x;
        puVar1[1] = frame_20.local_18.y;
        *(short *)(local_28 + 0x915) = frame_20.local_18.height;
        uVar4 = CONCAT11(PART(frame_20.local_18.y,1,1),PART(frame_20.local_18.x,1,1)) & 0xfefe;
        local_34 = uVar4 << 0x10;
        cStack_2e = (char)uVar4;
        cStack_2d = (char)(uVar4 >> 8);
        wrapped_cell_rectangle
                  (frame_20.local_10,CONCAT13(cStack_2b,
                                     CONCAT12(bStack_2c,CONCAT11(cStack_2d + -5,cStack_2e + -5))),
                   CONCAT13(cStack_2d + -5,
                            CONCAT12(cStack_2e + -5,CONCAT11(cStack_2d + '\x05',cStack_2e + '\x05'))
                           ));
        frame_20.local_18.height = average_height(frame_20.local_10);
        frame_20.local_18.height = frame_20.local_18.height + 10;
        *(short *)(local_28 + 0xa0b) = frame_20.local_18.height;
        create_object(7,8,(byte)local_24,&frame_20.local_18);
        pasVar10 = reincarnation_offsets;
        mark_reincarnation_site(puVar1,CONCAT31((int3)((uint)puVar8 >> 8),(byte)local_24),1);
        do {
          frame_20.local_20.height = *(short *)(local_28 + 0x915);
          local_36 = CONCAT11((char)((uint)*(undefined4 *)puVar1 >> 0x18),
                              (char)((uint)*(undefined4 *)puVar1 >> 8)) & 0xfefe;
          bStack_2c = (byte)local_36;
          cStack_2b = (char)(local_36 >> 8);
          bStack_2c = bStack_2c + *(char *)&((T_tile_animation *)pasVar10)->bl320_sprite_ptr;
          cStack_2b = cStack_2b + *(char *)((int)&((T_tile_animation *)pasVar10)->bl320_sprite_ptr + 1)
          ;
          frame_20.local_20.x = ((bStack_2c & 0xfe) + 1) * 0x100;
          local_2a = CONCAT11(cStack_2b,bStack_2c) & 0xfefe;
          frame_20.local_20.y = ((local_2a >> 8) + 1) * 0x100;
          iVar9 = calc_point_height(frame_20.local_20.x,frame_20.local_20.y);
          frame_20.local_20.height = (short)iVar9;
          poVar7 = create_object(5,0xc,(byte)local_24,&frame_20.local_20);
          if (poVar7 != (T_object *)0x0) {
            *puVar11 = poVar7->id;
          }
          puVar11 = puVar11 + 1;
          pasVar10 = (sbyte (*) [2])((int)&((T_tile_animation *)pasVar10)->bl320_sprite_ptr + 2);
        } while (pasVar10 < tile_animations);
        iVar9 = 0x5a810e;
        spell_type = 1;
        do {
          bVar5 = get_spell_stock(local_24,spell_type);
          cVar6 = get_gift_count(local_24,spell_type);
          *(byte *)(spell_type + 0xc3c + local_28) = cVar6 << 4 | bVar5;
          iVar12 = spell_type + 1;
          set_spell_stock(local_24,spell_type,(uint)*(byte *)(iVar9 + 0x2e));
          iVar9 = iVar9 + 0x3e;
          spell_type = iVar12;
        } while (iVar12 < 0x1f);
        if ((((byte)level_flags & 4) != 0) && (player_tribe * 0xc65 + 0x89d1c8 == local_28)) {
          local_34 = CONCAT31(((B3 *)((uint8_t *)&(local_34) + 1))->v,(char)(*puVar1 >> 8)) & 0xfffffffe;
          local_34 = CONCAT22(PART(local_34,2,2),
                              CONCAT11((char)((ushort)*(undefined2 *)(local_28 + 0x913) >> 8),
                                       (undefined1)local_34)) & 0xfffffeff;
          reveal_cells(5,local_34);
        }
        if (*(sbyte *)(local_28 + 0xc22) == player_tribe) {
          uVar2 = *(ushort *)(local_28 + 0x913);
          iVar9 = (int)player_tribe;
          puVar8 = &game_state.tribes[iVar9].camera_x;
          *puVar8 = *puVar1;
          game_state.tribes[iVar9].camera_y = uVar2;
          game_state.tribes[iVar9].camera_angle = 0;
          set_star_camera((short *)puVar8);
          rebuild_all_near_tiles = 1;
        }
      }
      local_28 = local_28 + 0xc65;
      local_24 = local_24 + 1;
    } while (local_24 < 4);
    close_panel(fixed_panel);
    disable_followers_tab();
    disable_buildings_tab();
    choose_spells_panel(1);
    open_panel(fixed_panel);
    show_spells_tab();
  }
  return;
}
