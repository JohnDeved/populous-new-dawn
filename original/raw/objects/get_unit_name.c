#include "../original.h"

// 00401bf0
/* The original's own names for every class and model */

void __cdecl
get_unit_name(ushort unit_class,ushort unit_type,wchar16 *class_name,wchar16 *type_name)

{
  _wcscpy(class_name,(wchar_t *)&DAT_00599828);
  _wcscpy(type_name,(wchar_t *)&DAT_00599828);
  switch(unit_class) {
  case 1:
    _wcscpy(class_name,u_PERSON_00599818);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Wild_0059980c);
      return;
    case 2:
      _wcscpy(type_name,u_Brave_00599800);
      return;
    case 3:
      _wcscpy(type_name,u_Warrior_005997f0);
      return;
    case 4:
      _wcscpy(type_name,u_Religious_005997dc);
      return;
    case 5:
      _wcscpy(type_name,(wchar_t *)&DAT_005997d4);
      return;
    case 6:
      _wcscpy(type_name,u_Super_Warrior_005997b8);
      return;
    case 7:
      _wcscpy(type_name,u_Medicine_Man_0059979c);
      return;
    case 8:
      _wcscpy(type_name,u_Angel_of_Death_0059977c);
      return;
    }
    break;
  case 2:
    _wcscpy(class_name,u_BUILDING_00599768);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Tepee_0059975c);
      return;
    case 2:
      _wcscpy(type_name,u_Tepee_Stage_2_00599740);
      return;
    case 3:
      _wcscpy(type_name,u_Tepee_Stage_3_00599724);
      return;
    case 4:
      _wcscpy(type_name,u_Drum_Tower_0059970c);
      return;
    case 5:
      _wcscpy(type_name,u_Temple_005996d4);
      return;
    case 6:
      _wcscpy(type_name,u_Spy_Train_005996c0);
      return;
    case 7:
      _wcscpy(type_name,u_Warrior_Train_005996a4);
      return;
    case 8:
      _wcscpy(type_name,u_Super_W_Train_00599688);
      return;
    case 9:
      _wcscpy(type_name,u_Reconversion_Centre_005996e4);
      return;
    case 10:
      _wcscpy(type_name,u_Wall_0059967c);
      return;
    case 0xb:
      _wcscpy(type_name,u_Gate_00599670);
      return;
    case 0xc:
      _wcscpy(type_name,u_Ignore_00599660);
      return;
    case 0xd:
      _wcscpy(type_name,u_BoatHut_1_0059964c);
      return;
    case 0xe:
      _wcscpy(type_name,u_BoatHut_2_00599638);
      return;
    case 0xf:
      _wcscpy(type_name,u_AirHut_1_00599624);
      return;
    case 0x10:
      _wcscpy(type_name,u_AirHut_2_00599610);
      return;
    case 0x11:
      _wcscpy(type_name,u_Guard_Post_005995f8);
      return;
    case 0x12:
      _wcscpy(type_name,u_Library_005995e8);
      return;
    case 0x13:
      _wcscpy(type_name,u_Prison_005995d8);
      return;
    }
    break;
  case 3:
    _wcscpy(class_name,u_CREATURE_005995c4);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Bear_005995b8);
      return;
    case 2:
      _wcscpy(type_name,u_Buffalo_005995a8);
      return;
    case 3:
      _wcscpy(type_name,u_Wolf_0059959c);
      return;
    case 4:
      _wcscpy(type_name,u_Eagle_00599590);
      return;
    case 5:
      _wcscpy(type_name,u_Rabbit_00599580);
      return;
    case 6:
      _wcscpy(type_name,u_Beaver_00599570);
      return;
    case 7:
      _wcscpy(type_name,u_Fish_00599564);
      return;
    }
    break;
  case 4:
    _wcscpy(class_name,u_VEHICLE_00599554);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Boat_1_00599544);
      return;
    case 2:
      _wcscpy(type_name,u_Boat_2_00599534);
      return;
    case 3:
      _wcscpy(type_name,u_Airship_1_00599520);
      return;
    case 4:
      _wcscpy(type_name,u_Airship_2_0059950c);
      return;
    }
    break;
  case 5:
    _wcscpy(class_name,u_SCENERY_005994fc);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Mass_Tree_005994e8);
      return;
    case 2:
      _wcscpy(type_name,u_Special_Tree_1_005994c8);
      return;
    case 3:
      _wcscpy(type_name,u_Special_Tree_2_005994a8);
      return;
    case 4:
      _wcscpy(type_name,u_Mass_Fruit_Tree_00599488);
      return;
    case 5:
      _wcscpy(type_name,u_Special_Fruit_Tree_1_0059945c);
      return;
    case 6:
      _wcscpy(type_name,u_Special_Fruit_Tree_2_00599430);
      return;
    case 7:
      _wcscpy(type_name,u_Plant_1_00599420);
      return;
    case 8:
      _wcscpy(type_name,u_Plant_2_00599410);
      return;
    case 9:
      _wcscpy(type_name,u_Head_00599404);
      return;
    case 10:
      _wcscpy(type_name,u_Fire_005993f8);
      return;
    case 0xb:
      _wcscpy(type_name,u_Wood_Pile_005993e4);
      return;
    case 0xc:
      _wcscpy(type_name,u_Reincarnation_Pillar_005993b8);
      return;
    case 0xd:
      _wcscpy(type_name,u_Rock_005993ac);
      return;
    case 0xe:
      _wcscpy(type_name,u_Portal_0059939c);
      return;
    case 0xf:
      _wcscpy(type_name,u_Island_0059938c);
      return;
    case 0x10:
      _wcscpy(type_name,u_Bridge_0059937c);
      return;
    case 0x12:
      _wcscpy(type_name,u_Top_Level_Scenery_00599358);
      return;
    case 0x13:
      _wcscpy(type_name,u_Sub_Level_Scenery_00599334);
      return;
    }
    break;
  case 6:
    _wcscpy(class_name,u_GENERAL_00599324);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Light_00599318);
      return;
    case 2:
      _wcscpy(type_name,u_Discovery_005992b4);
      return;
    case 3:
      _wcscpy(type_name,u_Debug_Static_005992fc);
      return;
    case 4:
      _wcscpy(type_name,u_Debug_Flying_005992e0);
      return;
    case 5:
      _wcscpy(type_name,u_Debug_Flag_005992c8);
      return;
    case 6:
      _wcscpy(type_name,u_Trigger_005992a4);
      return;
    case 10:
      _wcscpy(type_name,u_DiscoveryMarker_00599284);
      return;
    }
    break;
  case 7:
    _wcscpy(class_name,u_EFFECT_00599274);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Simple_blast_00599258);
      return;
    case 2:
      _wcscpy(type_name,u_Sprite_circles_00599238);
      return;
    case 3:
      _wcscpy(type_name,u_Smoke_0059922c);
      return;
    case 4:
      _wcscpy(type_name,u_Lightning_elem_0059920c);
      return;
    case 5:
      _wcscpy(type_name,u_Burn_cell_obstacles_005991e4);
      return;
    case 6:
      _wcscpy(type_name,u_Flatten_land_005991c8);
      return;
    case 7:
      _wcscpy(type_name,u_Move_rs_pillar_005991a8);
      return;
    case 8:
      _wcscpy(type_name,u_Prepare_rs_land_00599188);
      return;
    case 9:
      _wcscpy(type_name,u_Sphere_explode_1_00599164);
      return;
    case 10:
      _wcscpy(type_name,u_Fireball_00599150);
      return;
    case 0xb:
      _wcscpy(type_name,u_Firecloud_0059913c);
      return;
    case 0xc:
      _wcscpy(type_name,u_Ghost_army_00599124);
      return;
    case 0xd:
      _wcscpy(type_name,u_Invisibility_00599108);
      return;
    case 0xe:
      _wcscpy(type_name,u_Explode_bldg_partial_005990dc);
      return;
    case 0xf:
      _wcscpy(type_name,u_Volcano_005990cc);
      return;
    case 0x10:
      _wcscpy(type_name,u_Hypnotism_005990b8);
      return;
    case 0x11:
      _wcscpy(type_name,u_Lightning_bolt_00599098);
      return;
    case 0x12:
      _wcscpy(type_name,u_Swamp_0059908c);
      return;
    case 0x13:
      _wcscpy(type_name,u_Angel_of_death_0059906c);
      return;
    case 0x14:
      _wcscpy(type_name,u_Whirlwind_00599058);
      return;
    case 0x15:
      _wcscpy(type_name,u_Insect_plague_0059903c);
      return;
    case 0x16:
      _wcscpy(type_name,u_Firestorm_00599028);
      return;
    case 0x17:
      _wcscpy(type_name,u_Erosion_00599018);
      return;
    case 0x18:
      _wcscpy(type_name,u_Land_bridge_00599000);
      return;
    case 0x19:
      _wcscpy(type_name,u_Wrath_of_god_00598fe4);
      return;
    case 0x1a:
      _wcscpy(type_name,u_Earthquake_00598fb0);
      return;
    case 0x1b:
      _wcscpy(type_name,u_Fly_thingummy_00598f94);
      return;
    case 0x1c:
      _wcscpy(type_name,u_Sphere_explode_and_fire_00598f64);
      return;
    case 0x1d:
      _wcscpy(type_name,u_Big_fire_00598f50);
      return;
    case 0x1e:
      _wcscpy(type_name,u_Lightning_00598f3c);
      return;
    case 0x1f:
      _wcscpy(type_name,u_Flatten_00598f2c);
      return;
    case 0x20:
      _wcscpy(type_name,u_General_00598f1c);
      return;
    case 0x21:
      _wcscpy(type_name,u_Shape_sparkle_00598f00);
      return;
    case 0x22:
      _wcscpy(type_name,u_Lava_flow_00598eec);
      return;
    case 0x23:
      _wcscpy(type_name,u_Volcano_explosions_00598ec4);
      return;
    case 0x24:
      _wcscpy(type_name,u_Purify_land_00598eac);
      return;
    case 0x25:
      _wcscpy(type_name,u_Unpurify_land_00598e90);
      return;
    case 0x26:
      _wcscpy(type_name,u_Explosion_1_00598e78);
      return;
    case 0x27:
      _wcscpy(type_name,u_Explosion_2_00598e60);
      return;
    case 0x28:
      _wcscpy(type_name,u_Lava_Square_00598e48);
      return;
    case 0x29:
      _wcscpy(type_name,u_Whirlwind_element_00598e24);
      return;
    case 0x2a:
      _wcscpy(type_name,u_Lightning_strand_00598e00);
      return;
    case 0x2b:
      _wcscpy(type_name,u_Whirlwind_Dust_00598de0);
      return;
    case 0x2c:
      _wcscpy(type_name,u_Raise_land_00598dc8);
      return;
    case 0x2d:
      _wcscpy(type_name,u_Lower_land_00598db0);
      return;
    case 0x2e:
      _wcscpy(type_name,u_Hill_00598da4);
      return;
    case 0x2f:
      _wcscpy(type_name,u_Valley_00598d94);
      return;
    case 0x30:
      _wcscpy(type_name,u_Place_tree_00598d7c);
      return;
    case 0x31:
      _wcscpy(type_name,u_Rise_00598d70);
      return;
    case 0x32:
      _wcscpy(type_name,(wchar_t *)&DAT_00598d68);
      return;
    case 0x33:
      _wcscpy(type_name,u_Rein_rock_debris_00598d44);
      return;
    case 0x34:
      _wcscpy(type_name,u_Clear_mapwho_00598d28);
      return;
    case 0x35:
      _wcscpy(type_name,u_Place_shaman_00598d0c);
      return;
    case 0x36:
      _wcscpy(type_name,u_Place_wild_man_00598cec);
      return;
    case 0x37:
      _wcscpy(type_name,u_Building_smoke_00598ccc);
      return;
    case 0x38:
      _wcscpy(type_name,u_Much_Simpler_blast_00598c40);
      return;
    case 0x39:
      _wcscpy(type_name,u_Tumbling_branch_00598cac);
      return;
    case 0x3a:
      _wcscpy(type_name,u_Conversion_flash_00598c88);
      return;
    case 0x3b:
      _wcscpy(type_name,u_Hypnosis_flash_00598c68);
      return;
    case 0x3c:
      _wcscpy(type_name,u_Sparkle_00598c30);
      return;
    case 0x3d:
      _wcscpy(type_name,u_Small_Sparkle_00598c14);
      return;
    case 0x3e:
      _wcscpy(type_name,u_Explosion_3_00598bfc);
      return;
    case 0x3f:
      _wcscpy(type_name,u_Rock_Explosion_00598bdc);
      return;
    case 0x40:
      _wcscpy(type_name,u_Lava_gloop_00598bc4);
      return;
    case 0x41:
      _wcscpy(type_name,u_Splash_00598bb4);
      return;
    case 0x42:
      _wcscpy(type_name,u_Smoke_cloud_00598b9c);
      return;
    case 0x43:
      _wcscpy(type_name,u_Smoke_cloud_constant_00598b70);
      return;
    case 0x44:
      _wcscpy(type_name,u_Fireball_2_00598b58);
      return;
    case 0x45:
      _wcscpy(type_name,u_Ground_shockwave_00598b34);
      return;
    case 0x46:
      _wcscpy(type_name,u_Orbiter_00598b24);
      return;
    case 0x47:
      _wcscpy(type_name,u_Big_Sparkle_00598b0c);
      return;
    case 0x48:
      _wcscpy(type_name,u_Meteor_00598afc);
      return;
    case 0x49:
      _wcscpy(type_name,u_Convert_Wild_00598fc8);
      return;
    case 0x4a:
      _wcscpy(type_name,u_Bldg_smoke__full__00598ab8);
      return;
    case 0x4b:
      _wcscpy(type_name,u_Bldg_smoke__part__00598a94);
      return;
    case 0x4c:
      _wcscpy(type_name,u_Bldg_damaged_smoke_00598a6c);
      return;
    case 0x4d:
      _wcscpy(type_name,u_Delete_RS_Pillars_00598a48);
      return;
    case 0x4e:
      _wcscpy(type_name,u_Spell_Blast_00598a30);
      return;
    case 0x4f:
      _wcscpy(type_name,u_Firestorm_smoke_00598a10);
      return;
    case 0x50:
      _wcscpy(type_name,u_Player_dead_005989f8);
      return;
    case 0x51:
      _wcscpy(type_name,u_Reveal_Fog_Area_00598adc);
      return;
    case 0x52:
      _wcscpy(type_name,u_Shield_005989e8);
      return;
    case 0x53:
      _wcscpy(type_name,u_Boat_Hut_Repair_005989c8);
      return;
    case 0x54:
      _wcscpy(type_name,u_Swamp_reeds_005989b0);
      return;
    case 0x55:
      _wcscpy(type_name,u_Swamp_mist_00598998);
      return;
    case 0x57:
      _wcscpy(type_name,u_Bloodlust_00598984);
      return;
    case 0x58:
      _wcscpy(type_name,u_Teleport_00598970);
      return;
    case 0x59:
      _wcscpy(type_name,u_Atlantis_Set_00598954);
      return;
    case 0x5a:
      _wcscpy(type_name,u_Atlantis_Invoke_00598934);
      return;
    case 0x5b:
      _wcscpy(type_name,u_Statue_To_AOD_00598918);
      return;
    case 0x5c:
      _wcscpy(type_name,u_Fill_Spell_One_Shots_005988ec);
      return;
    case 0x5d:
      _wcscpy(type_name,u_Fire_Roll_Elem_005988cc);
      return;
    }
    break;
  case 8:
    _wcscpy(class_name,u_SHOT_005988c0);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Standard_Shot_005988a4);
      return;
    case 2:
      _wcscpy(type_name,u_Standard_Shot_2_00598884);
      return;
    case 4:
      _wcscpy(type_name,u_Fireball_Shot_00598868);
      return;
    case 7:
      _wcscpy(type_name,u_Volcano_Small_Fireball_Shot_00598830);
      return;
    case 8:
      _wcscpy(type_name,u_Volcano_Big_Fireball_Shot_005987fc);
      return;
    }
    break;
  case 9:
    _wcscpy(class_name,u_SHAPE_00598620);
    return;
  case 10:
    _wcscpy(class_name,u_INTERNAL_0059860c);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Formation_005985f8);
      return;
    case 2:
      _wcscpy(type_name,u_Beacon_005985e8);
      return;
    case 3:
      _wcscpy(type_name,(wchar_t *)&DAT_005985e0);
      return;
    case 4:
      _wcscpy(type_name,u_Soul_Convert_005985c4);
      return;
    case 5:
      _wcscpy(type_name,u_MM_Attract_005985ac);
      return;
    case 6:
      _wcscpy(type_name,u_Formation_00598598);
      return;
    case 7:
      _wcscpy(type_name,u_Obj_Face_00598584);
      return;
    case 8:
      _wcscpy(type_name,u_Fight_00598578);
      return;
    case 9:
      _wcscpy(type_name,u_Pre_Fight_00598564);
      return;
    case 10:
      _wcscpy(type_name,u_Guard_Control_00598548);
      return;
    case 0xc:
      _wcscpy(type_name,u_Soul_Convert_2_00598528);
      return;
    case 0xd:
      _wcscpy(type_name,u_DT_Beacon_00598514);
      return;
    case 0x10:
      _wcscpy(type_name,u_Guard_Post_Display_005984ec);
      return;
    case 0x12:
      _wcscpy(type_name,u_Wood_Distrib_005984d0);
      return;
    case 0x13:
      _wcscpy(type_name,u_Sinking_Bldg_005984b4);
      return;
    }
    break;
  case 0xb:
    _wcscpy(class_name,u_SPELL_005987f0);
    switch(unit_type) {
    case 1:
      _wcscpy(type_name,u_Burn_Spell_005987d8);
      return;
    case 2:
      _wcscpy(type_name,u_Blast_Spell_005987c0);
      return;
    case 3:
      _wcscpy(type_name,u_Lightning_Bolt_00598730);
      return;
    case 4:
      _wcscpy(type_name,u_Whirlwind_00598710);
      return;
    case 5:
      _wcscpy(type_name,u_Insect_Plague_005986f4);
      return;
    case 6:
      _wcscpy(type_name,u_Invisibility_0059878c);
      return;
    case 7:
      _wcscpy(type_name,u_Hypnotism_00598778);
      return;
    case 8:
      _wcscpy(type_name,u_Firestorm_005986e0);
      return;
    case 9:
      _wcscpy(type_name,u_Ghost_Army_005987a8);
      return;
    case 10:
      _wcscpy(type_name,u_Erosion_005986d0);
      return;
    case 0xb:
      _wcscpy(type_name,u_Swamp_00598724);
      return;
    case 0xc:
      _wcscpy(type_name,u_Land_Bridge_005986b8);
      return;
    case 0xd:
      _wcscpy(type_name,u_Angel_of_Death_0059977c);
      return;
    case 0xe:
      _wcscpy(type_name,u_Earthquake_00598760);
      return;
    case 0xf:
      _wcscpy(type_name,u_Flatten_Land_00598668);
      return;
    case 0x10:
      _wcscpy(type_name,u_Volcano_00598750);
      return;
    case 0x11:
      _wcscpy(type_name,u_Convert_Wild_0059869c);
      return;
    case 0x12:
      _wcscpy(type_name,u_Armageddon_00598684);
      return;
    case 0x13:
      _wcscpy(type_name,u_Shield_00598658);
      return;
    case 0x14:
      _wcscpy(type_name,u_Blood_Lust_00598640);
      return;
    case 0x15:
      _wcscpy(type_name,u_Teleport_0059862c);
    }
  }
  return;
}
