#include "../original.h"

// 0042c320
/* Load VSTART, VFRA and VELE and count the frames of each animation */

bool load_person_sprites(void)

{
  ushort *puVar1;
  T_vfra_struct_2 *pvVar2;
  T_animation_direction *pvVar3;
  bool bVar4;
  ushort *puVar5;
  ushort uVar6;
  uint uVar7;
  ushort *puVar8;
  int iVar9;
  T_animation_direction *pvVar10;
  int iVar11;
  ushort *puVar12;
  T_vele_struct *pvVar13;
  ushort *puVar14;
  bool bVar15;
  ushort *local_c;
  ushort *local_8;
  int local_4;

  uVar7 = load_resource(&DATA_VELE_0_ANI_sprite_005a5ab0);
  bVar15 = (char)uVar7 == '\0';
  if (!bVar15) {
    uVar7 = load_resource(&DATA_VSPR_0_INF_sprite_005a5bd0);
    bVar15 = (char)uVar7 == '\0';
  }
  uVar7 = big_temp_buffer;
  puVar12 = local_c;
  puVar14 = local_c;
  if (!bVar15) {
    reset_global_palettes_4a3200();
    no_file_message();
    file_name_validation(global_string_buffer,s_DATA_VSTART_0_ANI_0059c930);
    read_file_to_mem(global_string_buffer,uVar7,0xfffffff,&local_4);
    puVar12 = (ushort *)uVar7;
    if (local_4 == 0) {
      bVar15 = true;
    }
    else {
      local_8 = (ushort *)(local_4 + uVar7);
      reset_global_palettes_4a3200();
      no_file_message();
      file_name_validation(global_string_buffer,s_DATA_VFRA_0_ANI_0059c920);
      read_file_to_mem(global_string_buffer,local_8,0xfffffff,&local_4);
      puVar14 = local_8;
      if (local_4 == 0) {
        bVar15 = true;
      }
      else {
        local_c = (ushort *)((int)local_8 + local_4);
      }
    }
  }
  if (bVar15) goto LAB_0042c5ee;
  iVar11 = (int)local_c - (int)puVar14 >> 3;
  iVar9 = (int)local_8 - (int)puVar12 >> 2;
  vfra_related = (ushort *)malloc_1(iVar11 * 2);
  if (vfra_related == (ushort *)0x0) {
LAB_0042c4a6:
    bVar15 = true;
  }
  else {
    vfra_related_tail = (uint)(vfra_related + iVar11);
    vfra_related_2 = (T_vfra_struct_2 *)malloc_1(iVar11 * 6);
    if (vfra_related_2 == (T_vfra_struct_2 *)0x0) goto LAB_0042c4a6;
    vfra_related_2_tail = (T_vfra_struct *)(vfra_related_2 + iVar11);
    animation_directions = (T_animation_direction *)malloc_1(iVar9 * 6);
    if (animation_directions == (T_animation_direction *)0x0) goto LAB_0042c4a6;
    vstart_related_tail = (T_vfra_struct *)(animation_directions + iVar9);
  }
  puVar1 = puVar14;
  pvVar2 = vfra_related_2;
  if (!bVar15) {
    for (; pvVar3 = animation_directions, pvVar13 = vele_0_mem, puVar8 = vfra_related, puVar1 < local_c;
        puVar1 = puVar1 + 4) {
      pvVar2->first_element = *puVar1;
      pvVar2->width = (byte)puVar1[1];
      pvVar2->height = *(byte *)((int)puVar1 + 3);
      pvVar2->f3 = (byte)puVar1[2];
      pvVar2->f4 = *(byte *)((int)puVar1 + 5);
      pvVar2 = pvVar2 + 1;
    }
    for (; vele_0_mem = pvVar13, puVar12 < local_8; puVar12 = puVar12 + 2) {
      bVar4 = false;
      pvVar3->mirrored = (byte)puVar12[1];
      pvVar10 = animation_directions;
      if (animation_directions < pvVar3) {
        do {
          if (*pvVar10->frames == *puVar12) {
            bVar4 = true;
            break;
          }
          pvVar10 = pvVar10 + 1;
        } while (pvVar10 < pvVar3);
      }
      if (bVar4) {
        pvVar3->frame_count = pvVar10->frame_count;
        pvVar3->frames = pvVar10->frames;
      }
      else {
        pvVar3->frames = puVar8;
        uVar6 = *puVar12;
        pvVar3->frame_count = 0;
        puVar1 = puVar8;
        do {
          puVar5 = puVar14 + (uint)uVar6 * 4;
          puVar8 = puVar1;
          if (puVar5 <= puVar14) break;
          puVar8 = puVar1 + 1;
          *puVar1 = (ushort)((int)puVar5 - (int)puVar14 >> 3);
          pvVar3->frame_count = pvVar3->frame_count + 1;
          uVar6 = puVar5[3];
          puVar1 = puVar8;
        } while (*puVar12 != uVar6);
      }
      pvVar3 = pvVar3 + 1;
      pvVar13 = vele_0_mem;
    }
    if (pvVar13 < vele_0_end) {
      do {
        uVar6 = (pvVar13->sprite / 6) * 8;
        pvVar13->sprite = uVar6;
        pvVar13->sprite = uVar6 - 8;
        uVar6 = pvVar13->flags;
        pvVar13->flags = uVar6 & 0xfff0;
        if ((uVar6 & 1) != 0) {
          pvVar13->flags = uVar6 & 0xfff0 | 1;
        }
        if ((uVar6 & 2) != 0) {
          *(byte *)&pvVar13->flags = (byte)pvVar13->flags | 2;
        }
        if ((uVar6 & 4) != 0) {
          *(byte *)&pvVar13->flags = (byte)pvVar13->flags | 8;
        }
        pvVar13 = pvVar13 + 1;
      } while (pvVar13 < vele_0_end);
    }
  }
LAB_0042c5ee:
  if (bVar15) {
    if (animation_directions != (T_animation_direction *)0x0) {
      free_1(animation_directions);
      animation_directions = (T_animation_direction *)0x0;
      vstart_related_tail = (T_vfra_struct *)0x0;
    }
    if (vfra_related_2 != (T_vfra_struct_2 *)0x0) {
      free_1(vfra_related_2);
      vfra_related_2 = (T_vfra_struct_2 *)0x0;
      vfra_related_2_tail = (T_vfra_struct *)0x0;
    }
    if (vfra_related != (ushort *)0x0) {
      free_1(vfra_related);
      vfra_related = (ushort *)0x0;
      vfra_related_tail = 0;
    }
    if (vspr_0_loaded != 0) {
      free_sprite_2(&DATA_VSPR_0_INF_sprite_005a5bd0);
      vspr_0_loaded = 0;
      vspr_related = 0;
    }
    if (vele_0_mem != (T_vele_struct *)0x0) {
      free_sprite_2(&DATA_VELE_0_ANI_sprite_005a5ab0);
      vele_0_mem = (T_vele_struct *)0x0;
      vele_0_end = 0;
    }
  }
  return !bVar15;
}
