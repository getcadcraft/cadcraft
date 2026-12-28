---
title: Open from a drive of your own (WebDAV)
summary: Open and save drawings on a WebDAV drive of your own. Off until you switch it on; your browser talks to your server directly.
section: tasks
order: 141
keywords: webdav, drive, server, nas, network drive, outside file sources, remote files, cors, conflict, password, https
---

## What it does

CadCraft can open a drawing from a WebDAV drive of your own and save it back there. Many file servers and network storage boxes offer WebDAV. It is **off** until you switch it on. While it is off, no drive is listed and nothing is sent to one. (0.16 lab build.)

## Switch it on and add a drive

1. Open **Settings** ({{key:Mod+,}}), find {{ui:Outside file sources}} and choose {{ui:On}}.
2. Click {{ui:Add a drive…}}.
3. Type a name, the drive's address and, if the server asks for them, your user name and password.

The address must start with `https://`. `http://` is accepted only for a server on the computer you are sitting at (`localhost`), because the password would otherwise travel unprotected.

## Open and save

1. With the switch on, {{cmd:OPEN}} ({{key:Mod+O}}) first asks where from: {{ui:This computer}}, one of your drives, or a file you opened from a drive lately.
2. In a drive's file list, open folders and choose a file. Only kinds CadCraft opens can be chosen.
3. {{cmd:SAVE}} writes a DWG, DXF or CBOR drawing back to where it came from. The drawing's information panel shows the drive and the path.
4. {{cmd:SAVEAS}} has a {{ui:Save to}} list: choose a drive, then a folder and a name. You can make a new folder there.

Other kinds, such as SVG or PDF, come into a drawing as they do from your computer and are not written back.

To change a drive's name, address or sign-in, or to take it off the list, open **Settings** and use {{ui:Edit}} or {{ui:Remove}} beside it. The last eight files you opened or saved on drives are listed for reopening; the start screen's recent files do not include them.

If you switch {{ui:Outside file sources}} off while a drawing from a drive is open, {{ui:Save}} no longer writes to the drive: it saves as it does for a file on your computer, and says so.

## If the file changed on the drive

When someone else changed the file since you opened or saved it, {{ui:Save}} writes nothing and asks:

- {{ui:Keep mine as a copy}}: your drawing is written beside it under a new name, and that copy is now the drawing's file.
- {{ui:Overwrite}}: your drawing replaces the file on the drive.
- {{ui:Cancel}}: nothing is written.

## What your server must allow

Your browser talks to your server directly: there is no server of ours in between. A web page may only reach a server that allows it, so the drive's owner must set these three headers on its answers:

| Header | Value |
| --- | --- |
| `Access-Control-Allow-Origin` | the address of this app, `https://getcadcraft.com` |
| `Access-Control-Allow-Methods` | `GET, PUT, PROPFIND, MKCOL, OPTIONS` |
| `Access-Control-Allow-Headers` | `Authorization, Content-Type, Depth, If-Match, If-None-Match` |

The headers must also be on the answer to a wrong password, and the server must answer an `OPTIONS` request without asking for a sign-in. The sign-in is Basic authentication (user name and password). If your server is set up differently, the message says that it does not let web pages reach it.

A browser may also ask you to let the page reach a server on your own computer or local network.

## What is kept where

- The list of drives (name, address, user name) and the files you opened lately (drive and path) are kept in this browser on this computer. They are never written into a drawing.
- A password is kept only while the page is open. Tick {{ui:Remember on this computer}} to keep it: it is then stored **unencrypted** in this browser, so do not tick it on a shared computer.
- Removing a drive forgets its password and its recent files. Nothing on the drive is deleted.
- Studio Live, sheet sets, linked drawings and the automatic backup work with files on your computer, not with drives.
