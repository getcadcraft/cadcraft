---
title: Materials and textures
summary: Give solids, extruded objects and layers a material with a color, shine, see-through and a picture as texture, see it on the 3D tab, and keep it in the file.
section: tasks
order: 122
keywords: materials, material, texture, textures, MATERIALS, MAT, brick, wood, glass, see-through, transparency, shine, 3d material, material list, layer material, bring in materials
---

A drawing has its own list of materials. A material has a color, shine, see-through and, when you give it one, a picture that is drawn as its texture at a size you set.

## Try it: a brick box and a glass drum

This worked example is for the lab build. You need a picture of bricks on your device.

### Step 1: make the two materials

1. Type {{cmd:MATERIALS}}, press {{ui:New}} and name it `Brick`.
2. Press {{ui:Choose a picture file…}} and pick your brick picture. Set {{ui:Width}} to `1000` and {{ui:Height}} to `500`.
3. Press {{ui:New}} again, name it `Glass`, pick a blue {{ui:Color}} and set {{ui:See-through}} to about half. Press {{ui:Close}}.

### Step 2: put brick on a box

1. Type {{cmd:BOX}}, then `0,0`, then `2000,1500`, then the height `1500`.
2. Type {{cmd:CIRCLE}}, then the center `3400,750` and the radius `600`.
3. Type `3DORBIT` to go to the 3D tab, and click the box.
4. In the Properties panel, pick `Brick` in the {{ui:Material}} row under {{ui:3D solid}}.

### Step 3: make a glass drum

1. Go back to the {{ui:Model}} tab and select the circle.
2. Type {{cmd:CHPROP}}, then `T` for thickness, `900`, and {{key:Enter}} to finish.
3. Select the circle again, type {{cmd:MATERIALS}}, pick `Glass`, press {{ui:Give to selection}} and {{ui:Close}}.
4. Type `3DORBIT`. The circle is now a see-through drum beside the brick box.

## Make a material

1. Type {{cmd:MATERIALS}} (short: `MAT`).
2. Press {{ui:New}} and type a name.
3. Set {{ui:Color}}, {{ui:Shine}} and {{ui:See-through}}.
4. For a texture, press {{ui:Choose a picture file…}} (PNG, JPEG, BMP, GIF or TIFF), or pick a picture the drawing already has. {{ui:Width}} and {{ui:Height}} are the size one copy of the picture covers, in drawing units; {{ui:Turn}} and the two offsets move it.

{{ui:Copy}} makes another from the one picked. A new name is followed by the objects and layers that use it. {{ui:Remove}} asks first when the material is used; the objects then go back to their layer's material. {{cmd:PURGE}} lists materials nothing uses. Every change can be undone.

## Give it to things

- **An object:** select it and pick the material in the {{ui:Material}} row of the Properties panel: by layer, by block, or a named one.
- **A layer:** right-click the layer in the {{ui:Layers}} panel and pick {{ui:Material of this layer}}.
- **A 3D solid:** on the 3D tab, select the solid and pick it under {{ui:3D solid}} in the Properties panel. A solid with none takes the material of its layer.
- **Several at once:** select them, open {{cmd:MATERIALS}}, pick one and press {{ui:Give to selection}}. {{ui:Select them}} selects the objects that use the picked one.

## On the 3D tab

Solids, meshes, extruded objects (with a thickness) and solids from other programs show their material in the Shaded and Realistic styles. The texture is laid on by a box projection: flat onto each face from the nearest of the three directions, at the material's size. Other visual styles look as before.

## In the file

- **DXF, 2007 and newer:** materials are written as `MATERIAL` objects with the links, which other programs read. Older DXF versions have no place for them.
- **DWG:** CadCraft keeps the materials and links in its own record, so they are back when CadCraft opens the file. Materials another program put in a DWG are listed by name with the default look.
- The file keeps a texture's name, not the picture. Save writes pictures beside the drawing, and opening asks for them.

## From another drawing

{{cmd:CONTENT}} has a {{ui:Materials}} list: tick materials and press {{ui:Bring in}}. A block or layer you bring in brings the materials it uses. When this drawing has a different material of the same name, the new one comes in with a number after its name. See [Content from a drawing](topic:content-from-a-drawing).
