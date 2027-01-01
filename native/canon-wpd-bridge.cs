using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

namespace PhotoEZ.CanonWpdBridge
{
    [StructLayout(LayoutKind.Sequential)]
    public struct PROPERTYKEY
    {
        public Guid fmtid;
        public uint pid;
        public PROPERTYKEY(string g, uint p) { fmtid = new Guid(g); pid = p; }
    }

    [StructLayout(LayoutKind.Explicit, Size = 24)]
    public struct PropVariant
    {
        [FieldOffset(0)] public ushort vt;
        [FieldOffset(2)] public ushort wReserved1;
        [FieldOffset(4)] public ushort wReserved2;
        [FieldOffset(6)] public ushort wReserved3;
        [FieldOffset(8)] public uint uintVal;
        [FieldOffset(8)] public int intVal;
        [FieldOffset(8)] public IntPtr ptrVal;
    }

    [ComImport, Guid("a1567595-4c2f-4574-a6fa-ecef917b9a40"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPortableDeviceManager
    {
        void GetDevices([In, Out, MarshalAs(UnmanagedType.LPArray, ArraySubType = UnmanagedType.LPWStr)] string[] pPnPDeviceIDs, ref uint pcPnPDeviceIDs);
        void RefreshDeviceList();
        void GetDeviceFriendlyName([MarshalAs(UnmanagedType.LPWStr)] string pszPnPDeviceID, [Out, MarshalAs(UnmanagedType.LPArray)] char[] pDeviceFriendlyName, ref uint pcchDeviceFriendlyName);
        void GetDeviceDescription([MarshalAs(UnmanagedType.LPWStr)] string pszPnPDeviceID, [Out, MarshalAs(UnmanagedType.LPArray)] char[] pDeviceDescription, ref uint pcchDeviceDescription);
        void GetDeviceManufacturer([MarshalAs(UnmanagedType.LPWStr)] string pszPnPDeviceID, [Out, MarshalAs(UnmanagedType.LPArray)] char[] pDeviceManufacturer, ref uint pcchDeviceManufacturer);
    }

    [ComImport, Guid("625e2df8-6392-4cf0-9ad1-3cfa5f17775c"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPortableDevice
    {
        void Open([MarshalAs(UnmanagedType.LPWStr)] string pszPnPDeviceID, IPortableDeviceValues pClientInfo);
        void SendCommand(uint dwFlags, IPortableDeviceValues pParameters, out IPortableDeviceValues ppResults);
        void Content(out IntPtr ppContent);
        void Capabilities(out IntPtr ppCapabilities);
        void Cancel();
        void Close();
    }

    [ComImport, Guid("89b2e422-4f1b-4316-bcef-a44afea83eb3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPortableDevicePropVariantCollection
    {
        void GetCount(out uint pcElems);
        void GetAt(uint dwIndex, out PropVariant pValue);
        void Add(ref PropVariant pValue);
        void GetType(out ushort pvt);
        void ChangeType(ushort vt);
        void Clear();
        void RemoveAt(uint dwIndex);
    }

    [ComImport, Guid("6848f6f2-3155-4f86-b6f5-263eeeab3143"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IPortableDeviceValues
    {
        void GetCount(out uint pcelt);
        void GetAt(uint index, out PROPERTYKEY pKey, out PropVariant pValue);
        void SetValue(ref PROPERTYKEY key, ref PropVariant pValue);
        void GetValue(ref PROPERTYKEY key, out PropVariant pValue);
        void SetStringValue(ref PROPERTYKEY key, [MarshalAs(UnmanagedType.LPWStr)] string Value);
        void GetStringValue(ref PROPERTYKEY key, [MarshalAs(UnmanagedType.LPWStr)] out string pValue);
        void SetUnsignedIntegerValue(ref PROPERTYKEY key, uint Value);
        void GetUnsignedIntegerValue(ref PROPERTYKEY key, out uint pValue);
        void SetSignedIntegerValue(ref PROPERTYKEY key, int Value);
        void GetSignedIntegerValue(ref PROPERTYKEY key, out int pValue);
        void SetUnsignedLargeIntegerValue(ref PROPERTYKEY key, ulong Value);
        void GetUnsignedLargeIntegerValue(ref PROPERTYKEY key, out ulong pValue);
        void SetSignedLargeIntegerValue(ref PROPERTYKEY key, long Value);
        void GetSignedLargeIntegerValue(ref PROPERTYKEY key, out long pValue);
        void SetFloatValue(ref PROPERTYKEY key, float Value);
        void GetFloatValue(ref PROPERTYKEY key, out float pValue);
        void SetErrorValue(ref PROPERTYKEY key, int Value);
        void GetErrorValue(ref PROPERTYKEY key, out int pValue);
        void SetKeyValue(ref PROPERTYKEY key, ref PROPERTYKEY Value);
        void GetKeyValue(ref PROPERTYKEY key, out PROPERTYKEY pValue);
        void SetBoolValue(ref PROPERTYKEY key, int Value);
        void GetBoolValue(ref PROPERTYKEY key, out int pValue);
        void SetIUnknownValue(ref PROPERTYKEY key, [MarshalAs(UnmanagedType.IUnknown)] object pValue);
        void GetIUnknownValue(ref PROPERTYKEY key, [MarshalAs(UnmanagedType.IUnknown)] out object ppValue);
        void SetGuidValue(ref PROPERTYKEY key, ref Guid Value);
        void GetGuidValue(ref PROPERTYKEY key, out Guid pValue);
        void SetBufferValue(ref PROPERTYKEY key, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 2)] byte[] pValue, uint cbValue);
        void GetBufferValue(ref PROPERTYKEY key, out IntPtr ppValue, out uint pcbValue);
        void SetIPortableDeviceValuesValue(ref PROPERTYKEY key, IPortableDeviceValues pValue);
        void GetIPortableDeviceValuesValue(ref PROPERTYKEY key, out IPortableDeviceValues ppValue);
        void SetIPortableDevicePropVariantCollectionValue(ref PROPERTYKEY key, IPortableDevicePropVariantCollection pValue);
        void GetIPortableDevicePropVariantCollectionValue(ref PROPERTYKEY key, out IPortableDevicePropVariantCollection ppValue);
        void SetIPortableDeviceKeyCollectionValue(ref PROPERTYKEY key, IntPtr pValue);
        void GetIPortableDeviceKeyCollectionValue(ref PROPERTYKEY key, out IntPtr ppValue);
        void SetIPortableDeviceValuesCollectionValue(ref PROPERTYKEY key, IntPtr pValue);
        void GetIPortableDeviceValuesCollectionValue(ref PROPERTYKEY key, out IntPtr ppValue);
        void RemoveValue(ref PROPERTYKEY key);
        void CopyValuesFromPropertyStore(IntPtr pStore);
        void CopyValuesToPropertyStore(IntPtr pStore);
        void Clear();
    }

    internal static class CanonWpdSession
    {
        private static readonly Guid CLSID_PortableDeviceManager = new Guid("0af10cec-2ecd-4b92-9581-34f6ae0637f3");
        private static readonly Guid CLSID_PortableDevice = new Guid("728a21c5-3d9e-48d7-9810-864848f0f404");
        private static readonly Guid CLSID_PortableDeviceValues = new Guid("0c15d503-d017-47ce-9016-7b3f978721cc");
        private static readonly Guid CLSID_PortableDevicePropVariantCollection = new Guid("08a99e2f-6d6d-4b80-af5a-baf2bcbe4cb9");

        private static readonly Guid WPD_CATEGORY_MTP_EXT = new Guid("4d545058-1a2e-4106-a357-771e0819fc56");
        private static PROPERTYKEY WPD_PROPERTY_COMMON_COMMAND_CATEGORY = new PROPERTYKEY("F0422A9C-5DC8-4440-B5BD-5DF28835658A", 1001);
        private static PROPERTYKEY WPD_PROPERTY_COMMON_COMMAND_ID = new PROPERTYKEY("F0422A9C-5DC8-4440-B5BD-5DF28835658A", 1002);
        private static PROPERTYKEY WPD_PROPERTY_COMMON_HRESULT = new PROPERTYKEY("F0422A9C-5DC8-4440-B5BD-5DF28835658A", 1003);

        private static PROPERTYKEY WPD_CLIENT_NAME = new PROPERTYKEY("204D9F0C-2292-4080-9F42-40664E70F859", 2);
        private static PROPERTYKEY WPD_CLIENT_MAJOR_VERSION = new PROPERTYKEY("204D9F0C-2292-4080-9F42-40664E70F859", 3);
        private static PROPERTYKEY WPD_CLIENT_MINOR_VERSION = new PROPERTYKEY("204D9F0C-2292-4080-9F42-40664E70F859", 4);
        private static PROPERTYKEY WPD_CLIENT_REVISION = new PROPERTYKEY("204D9F0C-2292-4080-9F42-40664E70F859", 5);

        private static PROPERTYKEY MTP_OPCODE = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1001);
        private static PROPERTYKEY MTP_PARAMS = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1002);
        private static PROPERTYKEY MTP_RESP_CODE = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1003);
        private static PROPERTYKEY MTP_CTX = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1006);
        private static PROPERTYKEY MTP_TOTAL_SIZE = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1007);
        private static PROPERTYKEY MTP_TO_READ = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1008);
        private static PROPERTYKEY MTP_READ = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1009);
        private static PROPERTYKEY MTP_TO_WRITE = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1010);
        private static PROPERTYKEY MTP_DATA = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1012);
        private static PROPERTYKEY MTP_OPT_BUF = new PROPERTYKEY("4d545058-1a2e-4106-a357-771e0819fc56", 1013);

        private static readonly object UsbLock = new object();
        private static readonly object OutLock = new object();
        private static Stream StdOut;

        private static IPortableDevice Device;
        private static string ConnectedModel = "";
        private static string ConnectedDeviceId = "";
        private static volatile bool LiveViewWanted = false;
        private static volatile bool Running = true;

        private static IPortableDeviceValues NewValues()
        {
            return (IPortableDeviceValues)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_PortableDeviceValues));
        }

        private static IPortableDevicePropVariantCollection NewCollection(params uint[] vals)
        {
            var col = (IPortableDevicePropVariantCollection)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_PortableDevicePropVariantCollection));
            foreach (var v in vals)
            {
                var pv = new PropVariant { vt = 19, uintVal = v }; // VT_UI4
                col.Add(ref pv);
            }
            return col;
        }

        private static string JsonEscape(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            var sb = new StringBuilder(s.Length + 8);
            foreach (char c in s)
            {
                if (c == '\\') sb.Append("\\\\");
                else if (c == '"') sb.Append("\\\"");
                else if (c == '\r') sb.Append("\\r");
                else if (c == '\n') sb.Append("\\n");
                else if (c == '\t') sb.Append("\\t");
                else if (c < 32) sb.AppendFormat("\\u{0:X4}", (int)c);
                else sb.Append(c);
            }
            return sb.ToString();
        }

        private static void WritePacket(byte packetType, byte[] payload, int offset, int count)
        {
            lock (OutLock)
            {
                byte[] header = new byte[5];
                header[0] = packetType;
                header[1] = (byte)(count & 0xFF);
                header[2] = (byte)((count >> 8) & 0xFF);
                header[3] = (byte)((count >> 16) & 0xFF);
                header[4] = (byte)((count >> 24) & 0xFF);
                StdOut.Write(header, 0, 5);
                if (count > 0) StdOut.Write(payload, offset, count);
                StdOut.Flush();
            }
        }

        private static void SendJson(string json)
        {
            byte[] bytes = Encoding.UTF8.GetBytes(json);
            WritePacket(0x01, bytes, 0, bytes.Length);
        }

        private static uint ExecuteNoData(IPortableDevice dev, uint opcode, params uint[] ps)
        {
            var p = NewValues();
            Guid cat = WPD_CATEGORY_MTP_EXT;
            p.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            p.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 12);
            p.SetUnsignedIntegerValue(ref MTP_OPCODE, opcode);
            p.SetIPortableDevicePropVariantCollectionValue(ref MTP_PARAMS, NewCollection(ps));
            IPortableDeviceValues res;
            dev.SendCommand(0, p, out res);
            int hr;
            res.GetErrorValue(ref WPD_PROPERTY_COMMON_HRESULT, out hr);
            if (hr != 0) throw new COMException(string.Format("NoData op 0x{0:X4} hr=0x{1:X8}", opcode, hr), hr);
            uint rc;
            res.GetUnsignedIntegerValue(ref MTP_RESP_CODE, out rc);
            return rc;
        }

        private static uint ExecuteWrite(IPortableDevice dev, uint opcode, byte[] data, params uint[] ps)
        {
            var p = NewValues();
            Guid cat = WPD_CATEGORY_MTP_EXT;
            p.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            p.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 14);
            p.SetUnsignedIntegerValue(ref MTP_OPCODE, opcode);
            p.SetIPortableDevicePropVariantCollectionValue(ref MTP_PARAMS, NewCollection(ps));
            p.SetUnsignedLargeIntegerValue(ref MTP_TOTAL_SIZE, (ulong)data.Length);
            IPortableDeviceValues res;
            dev.SendCommand(0, p, out res);
            int hr;
            res.GetErrorValue(ref WPD_PROPERTY_COMMON_HRESULT, out hr);
            if (hr != 0) throw new COMException(string.Format("WriteInit op 0x{0:X4} hr=0x{1:X8}", opcode, hr), hr);
            string ctx;
            res.GetStringValue(ref MTP_CTX, out ctx);

            var pw = NewValues();
            pw.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            pw.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 16);
            pw.SetStringValue(ref MTP_CTX, ctx);
            pw.SetUnsignedIntegerValue(ref MTP_TO_WRITE, (uint)data.Length);
            pw.SetBufferValue(ref MTP_DATA, data, (uint)data.Length);
            IPortableDeviceValues rw;
            dev.SendCommand(0, pw, out rw);
            rw.GetErrorValue(ref WPD_PROPERTY_COMMON_HRESULT, out hr);
            if (hr != 0) throw new COMException(string.Format("WriteData op 0x{0:X4} hr=0x{1:X8}", opcode, hr), hr);

            var pe = NewValues();
            pe.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            pe.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 17);
            pe.SetStringValue(ref MTP_CTX, ctx);
            IPortableDeviceValues re;
            dev.SendCommand(0, pe, out re);
            uint rc;
            re.GetUnsignedIntegerValue(ref MTP_RESP_CODE, out rc);
            return rc;
        }

        private static byte[] ExecuteRead(IPortableDevice dev, uint opcode, out uint respCode, params uint[] ps)
        {
            var p = NewValues();
            Guid cat = WPD_CATEGORY_MTP_EXT;
            p.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            p.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 13);
            p.SetUnsignedIntegerValue(ref MTP_OPCODE, opcode);
            p.SetIPortableDevicePropVariantCollectionValue(ref MTP_PARAMS, NewCollection(ps));
            IPortableDeviceValues res;
            dev.SendCommand(0, p, out res);
            int hr;
            res.GetErrorValue(ref WPD_PROPERTY_COMMON_HRESULT, out hr);
            if (hr != 0) throw new COMException(string.Format("ReadInit op 0x{0:X4} hr=0x{1:X8}", opcode, hr), hr);
            string ctx;
            res.GetStringValue(ref MTP_CTX, out ctx);
            ulong total;
            res.GetUnsignedLargeIntegerValue(ref MTP_TOTAL_SIZE, out total);
            uint optBuf = 262144;
            try { res.GetUnsignedIntegerValue(ref MTP_OPT_BUF, out optBuf); } catch { }
            if (optBuf == 0) optBuf = 262144;

            var ms = new MemoryStream(total > 0 && total < 32 * 1024 * 1024 ? (int)total : 65536);
            ulong remaining = total;
            while (remaining > 0)
            {
                uint toRead = (uint)Math.Min((ulong)optBuf, remaining);
                var pr = NewValues();
                pr.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
                pr.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 15);
                pr.SetStringValue(ref MTP_CTX, ctx);
                pr.SetUnsignedIntegerValue(ref MTP_TO_READ, toRead);
                byte[] dummy = new byte[toRead];
                pr.SetBufferValue(ref MTP_DATA, dummy, toRead);
                IPortableDeviceValues rr;
                dev.SendCommand(0, pr, out rr);
                rr.GetErrorValue(ref WPD_PROPERTY_COMMON_HRESULT, out hr);
                if (hr != 0) throw new COMException(string.Format("ReadData op 0x{0:X4} hr=0x{1:X8}", opcode, hr), hr);
                uint readBytes;
                rr.GetUnsignedIntegerValue(ref MTP_READ, out readBytes);
                if (readBytes == 0) break;
                IntPtr ptr;
                uint bufLen;
                rr.GetBufferValue(ref MTP_DATA, out ptr, out bufLen);
                byte[] chunk = new byte[readBytes];
                Marshal.Copy(ptr, chunk, 0, (int)readBytes);
                Marshal.FreeCoTaskMem(ptr);
                ms.Write(chunk, 0, (int)readBytes);
                remaining -= readBytes;
            }

            var pe = NewValues();
            pe.SetGuidValue(ref WPD_PROPERTY_COMMON_COMMAND_CATEGORY, ref cat);
            pe.SetUnsignedIntegerValue(ref WPD_PROPERTY_COMMON_COMMAND_ID, 17);
            pe.SetStringValue(ref MTP_CTX, ctx);
            IPortableDeviceValues re;
            dev.SendCommand(0, pe, out re);
            re.GetUnsignedIntegerValue(ref MTP_RESP_CODE, out respCode);
            return ms.ToArray();
        }

        private static byte[] BuildSetPropPayload(uint propCode, uint val)
        {
            using (var ms = new MemoryStream(12))
            using (var bw = new BinaryWriter(ms))
            {
                bw.Write((uint)12);
                bw.Write(propCode);
                bw.Write(val);
                return ms.ToArray();
            }
        }

        private static bool FindCanonDevice(out string devId, out string friendlyName)
        {
            devId = null;
            friendlyName = null;
            var mgr = (IPortableDeviceManager)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_PortableDeviceManager));
            mgr.RefreshDeviceList();
            uint count = 0;
            mgr.GetDevices(null, ref count);
            if (count == 0) return false;
            string[] ids = new string[count];
            mgr.GetDevices(ids, ref count);
            foreach (var id in ids)
            {
                if (string.IsNullOrEmpty(id)) continue;
                uint len = 0;
                string name = "";
                try
                {
                    mgr.GetDeviceFriendlyName(id, null, ref len);
                    if (len > 0)
                    {
                        char[] buf = new char[len];
                        mgr.GetDeviceFriendlyName(id, buf, ref len);
                        name = new string(buf).TrimEnd('\0').Trim();
                    }
                }
                catch { }

                if (name.IndexOf("Canon", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    name.IndexOf("EOS", StringComparison.OrdinalIgnoreCase) >= 0 ||
                    id.IndexOf("vid_04a9", StringComparison.OrdinalIgnoreCase) >= 0)
                {
                    devId = id;
                    friendlyName = string.IsNullOrEmpty(name) ? "Canon EOS DSLR" : name;
                    return true;
                }
            }
            return false;
        }

        private static void CloseDeviceUnsafe()
        {
            if (Device != null)
            {
                try { ExecuteWrite(Device, 0x9110, BuildSetPropPayload(0xD1B0, 0)); } catch { }
                try { ExecuteNoData(Device, 0x9115, 0); } catch { }
                try { ExecuteNoData(Device, 0x9114, 0); } catch { }
                try { Device.Close(); } catch { }
                try { Marshal.ReleaseComObject(Device); } catch { }
                Device = null;
            }
            ConnectedModel = "";
            ConnectedDeviceId = "";
        }

        private static bool EnsureConnectedUnsafe(out string error)
        {
            error = null;
            if (Device != null)
            {
                try
                {
                    // Quick health probe via EOS_GetEvent (non-intrusive)
                    uint rc;
                    ExecuteRead(Device, 0x9116, out rc);
                    return true;
                }
                catch
                {
                    CloseDeviceUnsafe();
                }
            }

            string id, name;
            if (!FindCanonDevice(out id, out name))
            {
                error = "Kamera Canon DSLR tidak terdeteksi di USB. Pastikan kabel USB terpasang dan kamera ON.";
                return false;
            }

            try
            {
                var dev = (IPortableDevice)Activator.CreateInstance(Type.GetTypeFromCLSID(CLSID_PortableDevice));
                var ci = NewValues();
                ci.SetStringValue(ref WPD_CLIENT_NAME, "PhotoEZ");
                ci.SetUnsignedIntegerValue(ref WPD_CLIENT_MAJOR_VERSION, 1);
                ci.SetUnsignedIntegerValue(ref WPD_CLIENT_MINOR_VERSION, 0);
                ci.SetUnsignedIntegerValue(ref WPD_CLIENT_REVISION, 0);
                dev.Open(id, ci);

                ExecuteNoData(dev, 0x9114, 1); // EOS_SetRemoteMode(1)
                ExecuteNoData(dev, 0x9115, 1); // EOS_SetEventMode(1)
                try { ExecuteWrite(dev, 0x9110, BuildSetPropPayload(0xD11C, 4)); } catch { } // SaveTo Host RAM
                try { ExecuteNoData(dev, 0x911A, 0x0FFFFFFF, 0x1000, 1); } catch { } // SetPCStorageCapacity

                Device = dev;
                ConnectedModel = name;
                ConnectedDeviceId = id;
                return true;
            }
            catch (Exception ex)
            {
                CloseDeviceUnsafe();
                error = "Gagal membuka sesi Canon WPD: " + ex.Message;
                return false;
            }
        }

        private static void LiveViewLoop()
        {
            while (Running)
            {
                if (!LiveViewWanted)
                {
                    Thread.Sleep(40);
                    continue;
                }

                bool sentFrame = false;
                lock (UsbLock)
                {
                    if (!LiveViewWanted || Device == null)
                    {
                        continue;
                    }

                    try
                    {
                        uint rc;
                        byte[] raw = ExecuteRead(Device, 0x9153, out rc, 0x00100000);
                        if (rc == 0x2001 && raw.Length > 500)
                        {
                            // Locate JPEG SOI (0xFF 0xD8) inside Canon EVF buffer
                            int soi = -1;
                            int scanLimit = Math.Min(raw.Length - 1, 512);
                            for (int i = 0; i < scanLimit; i++)
                            {
                                if (raw[i] == 0xFF && raw[i + 1] == 0xD8)
                                {
                                    soi = i;
                                    break;
                                }
                            }
                            if (soi >= 0)
                            {
                                // Trim trailing metadata after JPEG EOI (0xFF 0xD9) if present
                                int end = raw.Length;
                                for (int i = raw.Length - 2; i > soi + 100; i--)
                                {
                                    if (raw[i] == 0xFF && raw[i + 1] == 0xD9)
                                    {
                                        end = i + 2;
                                        break;
                                    }
                                }
                                int jpegLen = end - soi;
                                if (jpegLen > 500)
                                {
                                    WritePacket(0x02, raw, soi, jpegLen);
                                    sentFrame = true;
                                }
                            }
                        }
                        else if (rc == 0xA102)
                        {
                            // ObjectNotReady (mirror still flipping up) — wait slightly
                        }
                    }
                    catch
                    {
                        // Camera disconnected or busy during Live View
                        LiveViewWanted = false;
                        CloseDeviceUnsafe();
                    }
                }

                Thread.Sleep(sentFrame ? 5 : 40);
            }
        }

        private static void HandleCapture(string reqId, string targetPath)
        {
            LiveViewWanted = false;
            lock (UsbLock)
            {
                string err;
                if (!EnsureConnectedUnsafe(out err))
                {
                    SendJson(string.Format("{{\"type\":\"captured\",\"id\":\"{0}\",\"ok\":false,\"error\":\"{1}\"}}",
                        JsonEscape(reqId), JsonEscape(err)));
                    return;
                }

                try
                {
                    uint rc;
                    // Turn off EVF briefly so mirror & optical AF behave cleanly, or keep shutter fast
                    try { ExecuteWrite(Device, 0x9110, BuildSetPropPayload(0xD1B0, 0)); } catch { }
                    Thread.Sleep(120);

                    // Ensure SaveTo = Host RAM and PC capacity announced
                    try { ExecuteWrite(Device, 0x9110, BuildSetPropPayload(0xD11C, 4)); } catch { }
                    try { ExecuteNoData(Device, 0x911A, 0x0FFFFFFF, 0x1000, 1); } catch { }

                    // Drain stale events before firing
                    try { ExecuteRead(Device, 0x9116, out rc); } catch { }

                    // Notify Node.js to trigger synchronized UI white flash
                    SendJson(string.Format("{{\"type\":\"shutter\",\"id\":\"{0}\"}}", JsonEscape(reqId)));

                    // Fire shutter: modern EOS RemoteReleaseOn/Off (0x9128/0x9129) with fallback to 0x910F
                    rc = ExecuteNoData(Device, 0x9128, 1, 0);
                    if (rc == 0x2005)
                    {
                        rc = ExecuteNoData(Device, 0x910F);
                    }
                    else
                    {
                        Thread.Sleep(120);
                        rc = ExecuteNoData(Device, 0x9128, 2, 0);
                        Thread.Sleep(150);
                        try { ExecuteNoData(Device, 0x9129, 2); } catch { }
                        try { ExecuteNoData(Device, 0x9129, 1); } catch { }
                    }

                    // Poll EOS_GetEvent (0x9116) for up to 12 seconds for RequestObjectTransfer (0xC186/0xC1A7) or ObjectAddedEx (0xC181)
                    uint jpegHandle = 0;
                    uint jpegSize = 0;
                    uint jpegEvent = 0;
                    uint fallbackHandle = 0;
                    uint fallbackSize = 0;
                    uint fallbackEvent = 0;

                    for (int attempt = 0; attempt < 80; attempt++)
                    {
                        byte[] ev = ExecuteRead(Device, 0x9116, out rc);
                        int pos = 0;
                        while (pos + 8 <= ev.Length)
                        {
                            uint recSize = BitConverter.ToUInt32(ev, pos);
                            uint evCode = BitConverter.ToUInt32(ev, pos + 4);
                            if (recSize < 8 || pos + recSize > ev.Length) break;

                            if (evCode == 0xC186 || evCode == 0xC1A7 || evCode == 0xC181)
                            {
                                uint handle = recSize >= 12 ? BitConverter.ToUInt32(ev, pos + 8) : 0;
                                uint fmt = recSize >= 16 ? BitConverter.ToUInt32(ev, pos + 12) : 0;
                                uint sz = recSize >= 24 ? BitConverter.ToUInt32(ev, pos + 20) : (recSize >= 20 ? BitConverter.ToUInt32(ev, pos + 16) : 0);

                                if (handle != 0)
                                {
                                    if (fmt == 0x3801)
                                    {
                                        jpegHandle = handle;
                                        jpegSize = sz;
                                        jpegEvent = evCode;
                                    }
                                    else if (fmt == 0xB103)
                                    {
                                        // RAW (.CR2) in RAW+JPEG mode: cancel/release camera RAM buffer so camera isn't stuck BUSY
                                        if (evCode == 0xC186 || evCode == 0xC1A7)
                                        {
                                            try { ExecuteNoData(Device, 0x9118, handle); } catch { }
                                        }
                                    }
                                    else if (fallbackHandle == 0)
                                    {
                                        fallbackHandle = handle;
                                        fallbackSize = sz;
                                        fallbackEvent = evCode;
                                    }
                                }
                            }
                            pos += (int)recSize;
                        }

                        if (jpegHandle != 0) break;
                        Thread.Sleep(150);
                    }

                    uint useHandle = jpegHandle != 0 ? jpegHandle : fallbackHandle;
                    uint useSize = jpegHandle != 0 ? jpegSize : fallbackSize;
                    uint useEvent = jpegHandle != 0 ? jpegEvent : fallbackEvent;

                    if (useHandle == 0)
                    {
                        SendJson(string.Format("{{\"type\":\"captured\",\"id\":\"{0}\",\"ok\":false,\"error\":\"Foto tidak diterima dari kamera. Pastikan lensa berhasil fokus (atau gunakan mode MF) dan tidak terkunci aplikasi lain.\"}}",
                            JsonEscape(reqId)));
                        return;
                    }

                    string dir = Path.GetDirectoryName(targetPath);
                    if (!string.IsNullOrEmpty(dir)) Directory.CreateDirectory(dir);

                    long totalWritten = 0;
                    using (var fs = File.Create(targetPath))
                    {
                        if (useEvent == 0xC186 || useEvent == 0xC1A7)
                        {
                            uint offset = 0;
                            uint chunkSize = 1048576; // 1MB chunks
                            while (true)
                            {
                                uint want = (useSize > 0) ? Math.Min(chunkSize, useSize - offset) : chunkSize;
                                if (want == 0) break;
                                byte[] part = ExecuteRead(Device, 0x9107, out rc, useHandle, offset, want);
                                if (part.Length == 0) break;
                                fs.Write(part, 0, part.Length);
                                offset += (uint)part.Length;
                                totalWritten = offset;
                                if (part.Length < want) break;
                                if (useSize > 0 && offset >= useSize) break;
                            }
                            try { ExecuteNoData(Device, 0x9117, useHandle); } catch { }
                        }
                        else
                        {
                            byte[] full = ExecuteRead(Device, 0x1009, out rc, useHandle);
                            fs.Write(full, 0, full.Length);
                            totalWritten = full.Length;
                        }
                    }

                    if (totalWritten < 10000)
                    {
                        SendJson(string.Format("{{\"type\":\"captured\",\"id\":\"{0}\",\"ok\":false,\"error\":\"Ukuran file hasil foto terlalu kecil ({1} bytes).\"}}",
                            JsonEscape(reqId), totalWritten));
                        return;
                    }

                    SendJson(string.Format("{{\"type\":\"captured\",\"id\":\"{0}\",\"ok\":true,\"path\":\"{1}\",\"bytes\":{2}}}",
                        JsonEscape(reqId), JsonEscape(targetPath), totalWritten));
                }
                catch (Exception ex)
                {
                    CloseDeviceUnsafe();
                    SendJson(string.Format("{{\"type\":\"captured\",\"id\":\"{0}\",\"ok\":false,\"error\":\"{1}\"}}",
                        JsonEscape(reqId), JsonEscape(ex.Message)));
                }
            }
        }

        [MTAThread]
        public static void Main(string[] args)
        {
            StdOut = Console.OpenStandardOutput();

            var lvThread = new Thread(LiveViewLoop);
            lvThread.IsBackground = true;
            lvThread.SetApartmentState(ApartmentState.MTA);
            lvThread.Start();

            SendJson("{\"type\":\"ready\"}");

            string line;
            while (Running && (line = Console.In.ReadLine()) != null)
            {
                line = line.Trim();
                if (line.Length == 0) continue;

                string[] parts = line.Split(new[] { '\t' }, 3);
                string cmd = parts[0].ToUpperInvariant();
                string reqId = parts.Length >= 2 ? parts[1] : "";
                string arg = parts.Length >= 3 ? parts[2] : "";

                if (cmd == "PING" || cmd == "STATUS")
                {
                    lock (UsbLock)
                    {
                        string err;
                        bool ok = EnsureConnectedUnsafe(out err);
                        SendJson(string.Format("{{\"type\":\"status\",\"id\":\"{0}\",\"connected\":{1},\"model\":\"{2}\",\"liveView\":{3},\"error\":\"{4}\"}}",
                            JsonEscape(reqId),
                            ok ? "true" : "false",
                            JsonEscape(ok ? ConnectedModel : "Canon DSLR (Tidak terdeteksi di USB)"),
                            LiveViewWanted ? "true" : "false",
                            JsonEscape(err ?? "")));
                    }
                }
                else if (cmd == "START_LV")
                {
                    lock (UsbLock)
                    {
                        string err;
                        bool ok = EnsureConnectedUnsafe(out err);
                        if (ok)
                        {
                            try
                            {
                                ExecuteWrite(Device, 0x9110, BuildSetPropPayload(0xD1B0, 2)); // PC EVF
                                LiveViewWanted = true;
                                SendJson(string.Format("{{\"type\":\"lv\",\"id\":\"{0}\",\"ok\":true,\"active\":true}}", JsonEscape(reqId)));
                            }
                            catch (Exception ex)
                            {
                                CloseDeviceUnsafe();
                                SendJson(string.Format("{{\"type\":\"lv\",\"id\":\"{0}\",\"ok\":false,\"active\":false,\"error\":\"{1}\"}}",
                                    JsonEscape(reqId), JsonEscape(ex.Message)));
                            }
                        }
                        else
                        {
                            SendJson(string.Format("{{\"type\":\"lv\",\"id\":\"{0}\",\"ok\":false,\"active\":false,\"error\":\"{1}\"}}",
                                JsonEscape(reqId), JsonEscape(err ?? "Kamera tidak terhubung")));
                        }
                    }
                }
                else if (cmd == "STOP_LV")
                {
                    LiveViewWanted = false;
                    lock (UsbLock)
                    {
                        if (Device != null)
                        {
                            try { ExecuteWrite(Device, 0x9110, BuildSetPropPayload(0xD1B0, 0)); } catch { }
                        }
                    }
                    SendJson(string.Format("{{\"type\":\"lv\",\"id\":\"{0}\",\"ok\":true,\"active\":false}}", JsonEscape(reqId)));
                }
                else if (cmd == "CAPTURE")
                {
                    HandleCapture(reqId, arg);
                }
                else if (cmd == "RESET")
                {
                    LiveViewWanted = false;
                    lock (UsbLock)
                    {
                        CloseDeviceUnsafe();
                    }
                    SendJson(string.Format("{{\"type\":\"reset\",\"id\":\"{0}\",\"ok\":true}}", JsonEscape(reqId)));
                }
                else if (cmd == "QUIT")
                {
                    LiveViewWanted = false;
                    Running = false;
                    lock (UsbLock)
                    {
                        CloseDeviceUnsafe();
                    }
                    break;
                }
            }

            LiveViewWanted = false;
            Running = false;
            lock (UsbLock)
            {
                CloseDeviceUnsafe();
            }
        }
    }
}
