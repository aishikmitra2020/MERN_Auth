import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { server } from '../main.jsx'
import { toast } from 'react-toastify'
import { AppData } from '../context/AppContext.jsx'

const VerifyOtp = () => {
  
  const input_count = 6;
  const [otpArray, setOtpArray] = useState(new Array(input_count).fill(""));
  const refArr = useRef([]);
  const [btnLoading, setBtnLoading] = useState(false);
  const navigate = useNavigate();
  const { setIsAuth, setUser } = AppData();

  useEffect(() => {
    refArr.current[0].focus();
  }, []);

  const handleChange = (e, index) => {
    const val = e.target.value.replace(/\D/g, '');

    const newOtpArray = [...otpArray];
    if (val.length > 1) {
      newOtpArray.fill('');
      val.slice(0, input_count - index).split('').forEach((digit, offset) => {
        newOtpArray[index + offset] = digit;
      });
    } else {
      newOtpArray[index] = val;
    }
    setOtpArray(newOtpArray);

    const nextIndex = Math.min(index + Math.max(val.length, 1), input_count - 1);
    if (val && nextIndex < input_count) {
      refArr.current[nextIndex]?.focus();
    }
  }

  const handleKeyDown = (e, index) => {
    if (e.key === 'Backspace' && !e.target.value && index > 0) {
      refArr.current[index - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      refArr.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < input_count - 1) {
      refArr.current[index + 1]?.focus();
    }
  }
  
  const submitHandler = async (e) => {
    e.preventDefault();

    const email = localStorage.getItem("email");
    const otp = otpArray.join("");

    if (!email) {
      toast.error("Please log in again to verify your OTP.");
      return;
    }

    if (!/^\d{6}$/.test(otp)) {
      toast.error("Please enter the complete 6-digit OTP.");
      return;
    }

    setBtnLoading(true);

    try {
      const { data } = await axios.post(`${server}/api/v1/verify`, {
        email, otp
      }, { withCredentials: true });

      toast.success(data.message);
      setIsAuth(true);
      setUser(data.user);
      localStorage.removeItem("email");
      navigate("/");

    } catch (err) {
      toast.error(
        err.response?.data?.message || "Unable to verify your OTP. Please try again."
      );
    } finally {
      setBtnLoading(false);
    }

  }

  return (
    <section className="text-gray-600 body-font">
      <div className="container px-5 py-24 mx-auto flex flex-wrap items-center">
        <div className="lg:w-3/5 md:w-1/2 md:pr-16 lg:pr-0 pr-0">
          <h1 className="title-font font-medium text-3xl text-gray-900">Slow-carb next level shoindcgoitch ethical authentic, poko scenester</h1>
          <p className="leading-relaxed mt-4">Poke slow-carb mixtape knausgaard, typewriter street art gentrify hammock starladder roathse. Craies vegan tousled etsy austin.</p>
        </div>
        <form onSubmit={submitHandler} className="lg:w-2/6 md:w-1/2 bg-gray-100 rounded-lg p-8 flex flex-col md:ml-auto w-full mt-10 md:mt-0">
          <h2 className="text-gray-900 text-lg font-medium title-font mb-5">Sign Up</h2>

          <div className="relative mb-4">
            <label htmlFor="otp-0" className="leading-7 text-sm text-gray-600">One-time password</label>
            <br />
            {
              otpArray.map((value, index) => (
                <input
                  className='w-18 mr-2 mb-1 text-center bg-white rounded-4xl border border-gray-300 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 text-base outline-none text-gray-700 py-1 px-3 leading-8 transition-colors duration-200 ease-in-out'
                  key={index}
                  id={`otp-${index}`}
                  type='text'
                  inputMode='numeric'
                  pattern='[0-9]*'
                  maxLength={6}
                  autoComplete={index === 0 ? 'one-time-code' : 'off'}
                  aria-label={`OTP digit ${index + 1}`}
                  ref={(input) => (refArr.current[index] = input)}
                  value={otpArray[index]}
                  onChange={(e) => handleChange(e, index)}
                  onKeyDown={(e) => handleKeyDown(e, index)}
                />
              ))
            }
          </div>

          <button disabled={btnLoading || otpArray.join("").length !== input_count} className="text-white bg-indigo-500 border-0 py-2 px-8 focus:outline-none hover:bg-indigo-600 rounded text-lg disabled:opacity-50">
            {btnLoading ? "Verifying..." : "Verify OTP"}
          </button>
          <Link to={"/login"} className="text-xs text-gray-500 mt-3">go to login page</Link>
        </form>
      </div>
    </section>
  )
}

export default VerifyOtp
