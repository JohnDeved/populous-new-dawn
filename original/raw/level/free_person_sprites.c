#include "../original.h"

// 0042aa60
/* Free the T_person sprites, their animation tables and the land textures */

void free_person_sprites(void)

{
  T_sprite_container *sprites;

  if (DAT_0059c76c < '\0') goto LAB_0042ab47;
  if (DAT_0059c76c == '\0') {
    sprites = &data_hspr0_0_dat_sprite2_005a4c10;
LAB_0042aa88:
    free_sprite_array(sprites);
  }
  else if (DAT_0059c76c == '\x01') {
    sprites = &data_hspr0_0_dat_sprite_005a52d0;
    goto LAB_0042aa88;
  }
  DAT_0059c76c = -1;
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
  set_global_resources('\0');
LAB_0042ab47:
  free_landscape_texture_memory();
  return;
}
